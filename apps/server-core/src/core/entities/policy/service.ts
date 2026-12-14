/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    BuiltInPolicyType,
    evaluateRecord,
    evaluateRecordOneOf,
    reachesRecordOneOf,
    scopeReadQuery,
} from '@authup/access';
import type { PolicyTypeDescription, ReadScope } from '@authup/access';
import type { IQuery } from '@rapiq/core';
import {
    ValidatorGroup,
    extendObject,
    hasOwnProperty,
    isUUID,
    removeObjectProperty,
} from '@authup/kit';
import { EntityConflictError, EntityNotFoundError, ValidationError } from '@authup/errors';
import { isEqual } from 'smob';
import {
    PermissionName,
    PolicyValidator,
} from '@authup/core-kit';
import type { Policy } from '@authup/core-kit';
import type { ActorContext, EntityRepositoryFindManyResult  } from '@authup/server-kit';
import type { IRealmCipher } from '../../key/types.ts';
import type { IRealmRepository } from '../realm/types.ts';
import type { IPolicyTypeRegistry } from '../../security/policy/types.ts';
import {
    AbstractEntityService,
    StaleRowSignal,
    assertRowUnchanged,
    retryOnStaleRow,
} from '@authup/server-kit';
import { POLICY_KEYS, PolicyAttributesValidator } from './attributes-validator.ts';
import { assertAttributesPolicyResource } from './resource.ts';
import type { IPolicyRepository, IPolicyService, PolicyGetOneOptions } from './types.ts';
import {
    decodeQuery,
    readResponseAttributeNames,
    redactUnreachedRelations,
    widenToSchema,
} from '../../query/index.ts';
import { policySchema } from './schema.ts';
import type { IClientRepository } from '../client/types.ts';
import { applyOwningClientRealm, findClientOwnedRowByKey, findClientOwnedRowForSave } from '../client/owner-realm.ts';
import { assertPolicyTreeOwner } from './ownership.ts';

function readOptions(row: Record<string, any>): Record<string, any> {
    const output : Record<string, any> = {};

    for (const [key, value] of Object.entries(row)) {
        if (!POLICY_KEYS.has(key)) {
            output[key] = value;
        }
    }

    return output;
}

/**
 * Apply an update to a row: the options are attribute rows the save
 * REPLACES, so a stored option the update does not carry, one the type does
 * not declare (#3669) and validation left out, is dropped. The authorized
 * row and the stored row are built by this one function, so they agree.
 */
function applyUpdate<T extends Record<string, any>>(row: T, validated: Partial<T>): T {
    for (const key of Object.keys(readOptions(row))) {
        if (!hasOwnProperty(validated, key)) {
            delete row[key];
        }
    }

    extendObject(row, validated);

    return row;
}

export type PolicyServiceContext = {
    repository: IPolicyRepository;
    realmRepository: IRealmRepository;
    clientRepository: IClientRepository;
    /**
     * The process's policy types: their validators decide which options a
     * policy stores (a type absent here accepts none), and their
     * descriptions are served to the UI.
     */
    policyTypes: IPolicyTypeRegistry;
    /**
     * Encrypts the secrets a policy type declares (`secrets`) under the key of
     * the policy's realm, the master realm's for a global policy. Without it
     * they are stored as given.
     */
    cipher?: IRealmCipher;
};

const PERMISSION_NAMES = [
    PermissionName.PERMISSION_READ,
    PermissionName.PERMISSION_UPDATE,
    PermissionName.PERMISSION_DELETE,
];

export class PolicyService extends AbstractEntityService implements IPolicyService {
    protected repository: IPolicyRepository;

    protected realmRepository: IRealmRepository;

    protected clientRepository: IClientRepository;

    protected validator: PolicyValidator;

    protected attributesValidator: PolicyAttributesValidator;

    protected policyTypes: IPolicyTypeRegistry;

    protected cipher?: IRealmCipher;

    constructor(ctx: PolicyServiceContext) {
        super();
        this.repository = ctx.repository;
        this.realmRepository = ctx.realmRepository;
        this.clientRepository = ctx.clientRepository;
        this.policyTypes = ctx.policyTypes;
        this.cipher = ctx.cipher;
        this.validator = new PolicyValidator();
        this.attributesValidator = new PolicyAttributesValidator(ctx.policyTypes.validators);
    }

    async getTypes(actor: ActorContext): Promise<PolicyTypeDescription[]> {
        // the create form needs them as much as the read pages do
        await actor.permissionEvaluator.preEvaluateOneOf({ name: [...PERMISSION_NAMES, PermissionName.PERMISSION_CREATE] });

        return this.policyTypes.getAll().map((definition) => ({
            type: definition.type,
            builtIn: this.policyTypes.isBuiltIn(definition.type),
            options: definition.descriptor.options,
            data: definition.descriptor.data,
        }));
    }

    async scopeRead(query: IQuery, actor: ActorContext): Promise<ReadScope> {
        return scopeReadQuery(query, actor.permissionEvaluator, {
            names: PERMISSION_NAMES,
            widen: widenToSchema(policySchema),
            clientAttributeName: 'clientId',
        });
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<Policy>> {
        const parsed = await decodeQuery(query, { schema: policySchema, actor });

        // the list's gate, shared with the entity's statistic (scopeRead):
        // a reach that lowers runs as WHERE, so pagination and totals stay
        // exact; a non-expressible policy falls back to the per-row loop below
        const scope = await this.scopeRead(parsed, actor);
        const { data: entities, meta } = await this.repository.findMany(scope.query);

        if (!scope.post) {
            return { data: this.concealSecrets(await redactUnreachedRelations(entities, parsed, policySchema, actor)), meta };
        }

        const data: Policy[] = [];

        for (const entity of entities) {
            const reached = await reachesRecordOneOf(actor.permissionEvaluator, {
                name: PERMISSION_NAMES,
                realm: entity.realmId,
                owner: entity.clientId ?? null,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: entity,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readResponseAttributeNames(entity, scope.query),
                },
            });

            if (!reached) {
                continue;
            }

            data.push(entity);
        }

        return {
            data: this.concealSecrets(await redactUnreachedRelations(data, scope.query, policySchema, actor)),
            meta,
        };
    }

    async getOne(
        idOrName: string,
        actor: ActorContext,
        options: PolicyGetOneOptions = {},
    ): Promise<Policy> {
        await actor.permissionEvaluator.preEvaluateOneOf({ name: PERMISSION_NAMES });

        const row = await findClientOwnedRowByKey(idOrName, {
            repository: this.repository,
            realmRepository: this.realmRepository,
            clientRepository: this.clientRepository,
        }, options);
        const entity = row ? await this.repository.findOneById(row.id) : null;

        if (!entity) {
            throw new EntityNotFoundError();
        }

        await evaluateRecordOneOf(actor.permissionEvaluator, {
            name: PERMISSION_NAMES,
            realm: entity.realmId,
            owner: entity.clientId ?? null,
            data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
        });

        if (options.expanded) {
            const tree = await this.repository.findDescendantsTree(entity);

            // an unowned tree may mix realms, and attribute reach differs per node
            const visit = async (nodes: Policy[] | undefined) => {
                for (const node of nodes ?? []) {
                    await evaluateRecordOneOf(actor.permissionEvaluator, {
                        name: PERMISSION_NAMES,
                        realm: node.realmId,
                        owner: node.clientId ?? null,
                        data: { [BuiltInPolicyType.ATTRIBUTES]: node },
                    });

                    await visit(node.children);
                }
            };

            await visit(tree.children);

            return this.concealSecret(tree);
        }

        return this.concealSecret(entity);
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<Policy> {
        const { entity } = await this.save(undefined, data, actor);

        return entity;
    }

    async update(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<Policy> {
        const { entity } = await this.save(idOrName, data, actor, { updateOnly: true });

        return entity;
    }

    async save(
        idOrName: string | undefined,
        data: Record<string, any>,
        actor: ActorContext,
        options: { updateOnly?: boolean } = {},
    ): Promise<{
        entity: Policy,
        created: boolean
    }> {
        let entity: Policy | null | undefined;

        if (idOrName) {
            entity = await findClientOwnedRowForSave(idOrName, data, {
                repository: this.repository,
                realmRepository: this.realmRepository,
                actor,
                permissionNames: [
                    PermissionName.PERMISSION_CREATE,
                    PermissionName.PERMISSION_UPDATE,
                ],
            });

            // Only a NAME key may upsert-create. A uuid key matching neither
            // an id nor a name is a 404 (creating would write a different id).
            if (!entity && (options.updateOnly || isUUID(idOrName))) {
                throw new EntityNotFoundError();
            }
        } else if (options.updateOnly) {
            throw new EntityNotFoundError();
        }

        if (entity) {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.PERMISSION_UPDATE });

            if (entity.builtIn) {
                throw new ValidationError('A built-in policy can not be updated.');
            }

            return {
                entity: this.concealSecret(await this.saveUpdate(entity, data, actor)),
                created: false,
            };
        }

        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.PERMISSION_CREATE });

        const validated = await this.validate(data, ValidatorGroup.CREATE);

        await this.repository.validateJoinColumns(validated);

        const parentId = validated.parentId ?? null;

        if (parentId) {
            await this.evaluateParent(actor, parentId, {
                loaded: validated.parent,
                attach: true,
                childClientId: validated.clientId ?? null,
            });
        }

        this.assertParentType(validated);

        applyOwningClientRealm(validated);

        await this.evaluateChildren(
            actor,
            validated.children,
            validated.clientId ?? null,
            validated.realmId ?? null,
        );

        validated.realmId = validated.realmId ?? null;

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.PERMISSION_CREATE,
            realm: validated.realmId ?? null,
            owner: validated.clientId ?? null,
            data: { [BuiltInPolicyType.ATTRIBUTES]: validated },
        });

        await this.repository.checkUniqueness(validated);

        await this.protectSecrets(validated, data, validated.type, validated.realmId);

        entity = this.repository.create(validated);
        await this.repository.save(entity);

        return {
            entity: this.concealSecret(entity),
            created: true,
        };
    }

    /**
     * The update is authorized outside its write transaction (#3526) and the
     * row read again before the write, under its lock on mysql and postgres:
     * a column or an option changed in between aborts the write, which is
     * then authorized again against the fresh row (#4047). better-sqlite3
     * re-reads without a lock, so a write landing after that re-read is not
     * caught there. The options are attribute rows, which assertRowUnchanged
     * does not compare, so they are compared on their own.
     */
    private async saveUpdate(
        entity: Policy,
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<Policy> {
        const { id } = entity;

        return retryOnStaleRow({
            row: await this.repository.findOneById(id) ?? entity,
            reread: () => this.repository.findOneById(id),
        }, async (stored) => {
            if (stored.builtIn) {
                throw new ValidationError('A built-in policy can not be updated.');
            }

            const before: Partial<Policy> = { ...stored };

            // the options are attribute rows the policy saves by REPLACE: an
            // update keeps every stored option the body does not name
            const storedOptions = readOptions(stored);

            const validated = await this.validate(data, ValidatorGroup.UPDATE, stored, storedOptions);

            await this.repository.validateJoinColumns(validated);

            const parentId = validated.parentId ?? null;

            if (typeof validated.parentId !== 'undefined' && parentId !== (stored.parentId ?? null)) {
                if (parentId) {
                    await this.evaluateParent(actor, parentId, {
                        loaded: validated.parent,
                        attach: true,
                        childClientId: stored.clientId ?? null,
                    });
                }

                if (stored.parentId) {
                    await this.evaluateParent(actor, stored.parentId);
                }
            }

            this.assertParentType(validated);

            await this.evaluateChildren(
                actor,
                validated.children,
                stored.clientId ?? null,
                stored.realmId ?? null,
            );

            await this.evaluateUpdate(
                actor,
                PermissionName.PERMISSION_UPDATE,
                { ...stored, ...storedOptions },
                applyUpdate({ ...stored }, validated),
                {
                    realm: (row) => row.realmId,
                    owner: (row) => row.clientId ?? null,
                },
            );

            await this.repository.checkUniqueness(validated, stored);

            // a secret the body does not carry is kept, and was encrypted when written
            await this.protectSecrets(validated, data, stored.type, stored.realmId);

            return this.repository.transaction(async (repository) => {
                const current = await repository.findOneById(id);

                if (!current) {
                    throw new EntityNotFoundError();
                }

                assertRowUnchanged(before, current);

                if (!isEqual(storedOptions, readOptions(current))) {
                    throw new StaleRowSignal();
                }

                applyUpdate(current, validated);

                await repository.save(current);

                return current;
            });
        });
    }

    /**
     * Encrypt the secrets the body supplies, on the node and on each child
     * the body creates with it. The policy keeps the plaintext until the
     * write was authorized, so its policies read the value given.
     */
    private async protectSecrets(
        node: Record<string, any>,
        input: Record<string, any>,
        type: unknown,
        realmId: string | null | undefined,
    ): Promise<void> {
        const secrets = typeof type === 'string' ? this.policyTypes.get(type)?.secrets ?? [] : [];

        for (const key of secrets) {
            const value = input[key];

            if (typeof value === 'string' && value.length > 0 && node[key] === value) {
                node[key] = await this.encryptSecret(value, realmId);
            }
        }

        if (Array.isArray(node.children) && Array.isArray(input.children)) {
            for (const [index, child] of node.children.entries()) {
                const childInput = input.children[index];

                if (child && childInput && typeof childInput === 'object') {
                    await this.protectSecrets(child, childInput, child.type, child.realmId ?? realmId);
                }
            }
        }
    }

    private async encryptSecret(value: string, realmId: string | null | undefined): Promise<string> {
        if (!this.cipher) {
            return value;
        }

        const id = realmId || (await this.realmRepository.resolve(undefined, true)).id;

        return this.cipher.encrypt(value, id);
    }

    /**
     * A secret is written, never answered: removed from the policy and every
     * child it carries.
     */
    private concealSecret<T extends Policy>(policy: T): T {
        const secrets = this.policyTypes.get(policy.type)?.secrets ?? [];
        const record = policy as Record<string, any>;

        for (const key of secrets) {
            delete record[key];
        }

        if (Array.isArray(policy.children)) {
            this.concealSecrets(policy.children);
        }

        return policy;
    }

    private concealSecrets<T extends Policy>(policies: T[]): T[] {
        for (const policy of policies) {
            this.concealSecret(policy);
        }

        return policies;
    }

    private assertParentType(validated: Policy): void {
        if (
            validated.parent &&
            validated.parent.type !== BuiltInPolicyType.COMPOSITE
        ) {
            throw new ValidationError('The parent policy must be of type group.');
        }
    }

    /**
     * Attaching a child to a composite, detaching one or deleting one changes
     * the composite's expression, so it needs authority over the parent. The
     * authority is evaluated before the parent's type or built-in flag is
     * answered, so a caller without it learns only that the parent exists.
     * Only attaching is refused for a built-in parent: detaching a child from
     * one stays possible, so it can be cleaned up.
     */
    private async evaluateParent(
        actor: ActorContext,
        id: string,
        options: {
            loaded?: Policy | null,
            attach?: boolean,
            childClientId?: string | null
        } = {},
    ): Promise<void> {
        const parent = options.loaded ?? await this.repository.findOneBy({ id });

        if (!parent) {
            if (options.attach) {
                throw new ValidationError('The parent policy does not exist.');
            }

            return;
        }

        if (options.attach) {
            assertPolicyTreeOwner(parent, { clientId: options.childClientId ?? null });
        }

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.PERMISSION_UPDATE,
            realm: parent.realmId ?? null,
            owner: parent.clientId ?? null,
            data: { [BuiltInPolicyType.ATTRIBUTES]: parent },
        });

        if (options.attach && parent.builtIn) {
            throw new ValidationError('A child can not be attached to a built-in policy.');
        }
    }

    private async evaluateChildren(
        actor: ActorContext,
        children: Policy[] | undefined,
        ownerClientId: string | null,
        realmId: string | null,
    ): Promise<void> {
        if (!Array.isArray(children)) {
            return;
        }

        for (const child of children) {
            // a nested child's parent is the policy it is nested in
            delete (child as Partial<Policy>).parentId;
            // children inherit the owner, so a body cannot mix owners in one tree
            child.clientId = ownerClientId;
            child.realmId = ownerClientId ? realmId : (child.realmId ?? null);

            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.PERMISSION_CREATE,
                realm: child.realmId,
                owner: child.clientId,
                data: { [BuiltInPolicyType.ATTRIBUTES]: child },
            });

            await this.evaluateChildren(actor, child.children, ownerClientId, realmId);
        }
    }

    private async validate(
        data: Record<string, any>,
        group: string,
        stored?: Policy,
        storedOptions: Record<string, any> = {},
    ): Promise<Policy> {
        const validated = await this.validator.run(data, { group });

        // `type` is create-only, so an update reads its options by the stored type
        const resolvedType = stored?.type ?? data.type;
        // a stored option the body sets to null is deleted, never validated
        const input = { ...data };
        const kept = { ...storedOptions };
        const cleared : Record<string, null> = {};

        for (const key of Object.keys(storedOptions)) {
            if (input[key] === null) {
                delete input[key];
                delete kept[key];
                cleared[key] = null;
            }
        }

        // the stored options are validated with the body's over them; a type
        // without a validator accepts none from the body and keeps those it has
        const attributes = this.attributesValidator.has(resolvedType) ?
            await this.attributesValidator.run({
                ...kept,
                ...input,
                type: resolvedType,
            }, { group }) :
            { ...kept, ...await this.attributesValidator.run({ ...input, type: resolvedType }, { group }) };

        Object.assign(attributes, cleared);

        if (resolvedType === BuiltInPolicyType.ATTRIBUTES) {
            assertAttributesPolicyResource(attributes);
        }

        // An identity policy naming no type passes every identity, and its
        // evaluator does not apply `invert` to that: the combination would be
        // stored as a negation and evaluate as none.
        if (
            resolvedType === BuiltInPolicyType.IDENTITY &&
            (validated.invert ?? stored?.invert) &&
            !(Array.isArray(attributes.types) && attributes.types.length > 0)
        ) {
            throw new ValidationError('An inverted identity policy must name the identity types it excludes.');
        }

        extendObject(validated, attributes);

        // each child is a policy of its own: validated here, with its own type's validator
        if (Array.isArray(data.children)) {
            if (resolvedType === BuiltInPolicyType.COMPOSITE) {
                const promises = data.children.map(
                    (child) => this.validate(child, group),
                );

                validated.children = await Promise.all(promises);
            }
        }

        return validated;
    }

    async delete(
        id: string,
        actor: ActorContext,
    ): Promise<Policy> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.PERMISSION_DELETE });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        const { id: entityId } = entity;

        // The subtree is authorized outside the delete's transaction (#3526)
        // and read again under its lock; a child attached or changed in
        // between aborts the delete, which is then authorized again.
        const deleted = await retryOnStaleRow({
            row: entity,
            reread: () => this.repository.findOneBy({ id: entityId }),
        }, async (stored) => {
            if (stored.builtIn) {
                throw new ValidationError('A built-in policy can not be deleted.');
            }

            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.PERMISSION_DELETE,
                realm: stored.realmId,
                owner: stored.clientId ?? null,
                data: { [BuiltInPolicyType.ATTRIBUTES]: stored },
            });

            if (stored.parentId) {
                await this.evaluateParent(actor, stored.parentId);
            }

            // deleteFromTree removes the whole subtree, so every descendant is
            // a delete of its own, evaluated in its own realm
            const descendants = await this.repository.findDescendants(stored);

            for (const descendant of descendants) {
                await evaluateRecord(actor.permissionEvaluator, {
                    name: PermissionName.PERMISSION_DELETE,
                    realm: descendant.realmId ?? null,
                    owner: descendant.clientId ?? null,
                    data: { [BuiltInPolicyType.ATTRIBUTES]: descendant },
                });
            }

            const holdsBuiltIn = descendants.some((descendant) => descendant.builtIn);

            if (holdsBuiltIn) {
                throw new ValidationError('A policy holding a built-in policy can not be deleted.');
            }

            const before: Partial<Policy> = { ...stored };
            const evaluated = new Map(descendants.map((descendant) => [descendant.id, { ...descendant }]));

            await this.repository.transaction(async (repository) => {
                const current = await repository.findOneBy({ id: entityId });

                if (!current) {
                    throw new EntityNotFoundError();
                }

                assertRowUnchanged(before, current);

                const fresh = await repository.findDescendants(current);

                if (fresh.length !== evaluated.size) {
                    throw new StaleRowSignal();
                }

                for (const descendant of fresh) {
                    const snapshot = evaluated.get(descendant.id);

                    if (!snapshot) {
                        throw new StaleRowSignal();
                    }

                    assertRowUnchanged(snapshot, descendant);
                }

                // detaching a policy would widen what it narrows: a grant or
                // a permission bound to it, or a client's access gate
                const uses = await repository.countUses([current.id, ...fresh.map((descendant) => descendant.id)]);

                if (uses > 0) {
                    throw new EntityConflictError(`The policy is still in use (${uses} reference${uses === 1 ? '' : 's'}).`);
                }

                await repository.deleteFromTree(current);
            });

            return stored;
        });

        deleted.id = entityId;

        // todo: remove after PolicyEntity - parent delete on cascade
        removeObjectProperty(deleted, 'children');

        return deleted;
    }
}
