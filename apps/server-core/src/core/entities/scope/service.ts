/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ScopeQueryOptions, ScopedQuery } from '@authup/access';
import {
    BuiltInPolicyType,
    evaluateRecord,
    evaluateRecordOneOf,
    isPermissionAttributesError,
    omitRecordAttributes,
    readScoped,
    scopeQuery,
} from '@authup/access';
import type { IQuery } from '@rapiq/core';
import { ValidatorGroup, isUUID } from '@authup/kit';
import { EntityNotFoundError } from '@authup/errors';
import {
    PermissionName,
    ScopeValidator,
} from '@authup/core-kit';
import type { Scope } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import type { IRealmRepository } from '../realm/types.ts';
import { AbstractEntityService } from '@authup/server-kit';
import type { IScopeRepository, IScopeService } from './types.ts';
import {
    decodeQuery,
    readRecordAttributeNames,
    readRequestAttributeNames,
    trimReachCheckFields,
    widenToSchema,
} from '../../query/index.ts';
import { scopeSchema } from './schema.ts';
import { findOneByIdOrNameKey } from '../id-or-name.ts';

export type ScopeServiceContext = {
    repository: IScopeRepository;
    realmRepository: IRealmRepository;
};

const PERMISSION_NAMES = [
    PermissionName.SCOPE_READ,
    PermissionName.SCOPE_UPDATE,
    PermissionName.SCOPE_DELETE,
];

const READ_SCOPE: ScopeQueryOptions = {
    names: PERMISSION_NAMES,
    widen: widenToSchema(scopeSchema),
    schema: scopeSchema,
};

export class ScopeService extends AbstractEntityService implements IScopeService {
    protected repository: IScopeRepository;

    protected realmRepository: IRealmRepository;

    protected validator: ScopeValidator;

    constructor(ctx: ScopeServiceContext) {
        super();
        this.repository = ctx.repository;
        this.realmRepository = ctx.realmRepository;
        this.validator = new ScopeValidator();
    }

    async scopeRead(query: IQuery, actor: ActorContext): Promise<ScopedQuery> {
        return scopeQuery(query, actor.permissionEvaluator, READ_SCOPE);
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<Scope>> {
        // the gate is shared with the entity's statistic (scopeRead): a reach
        // that lowers runs as WHERE, so pagination and totals stay exact
        return readScoped(await decodeQuery(query, { schema: scopeSchema, actor }), actor.permissionEvaluator, {
            ...READ_SCOPE,
            execute: (scoped) => this.repository.findMany(scoped),
            recordTarget: (row, scope) => ({
                realm: row.realmId,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: row,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRequestAttributeNames(row, scopeSchema, scope.query),
                },
            }),
            finish: (rows, scope) => trimReachCheckFields(rows, scope.query),
        });
    }

    async getOne(
        idOrName: string,
        actor: ActorContext,
    ): Promise<Scope> {
        await actor.permissionEvaluator.preEvaluateOneOf({ name: PERMISSION_NAMES });

        let entity = await this.repository.findOneByIdOrName(idOrName);

        if (!entity) {
            throw new EntityNotFoundError();
        }

        try {
            await evaluateRecordOneOf(actor.permissionEvaluator, {
                name: PERMISSION_NAMES,
                realm: entity.realmId,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: entity,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRecordAttributeNames(entity, scopeSchema),
                },
            });
        } catch (e) {
            if (!isPermissionAttributesError(e)) {
                throw e;
            }

            entity = omitRecordAttributes(entity, e.names);
        }

        return entity;
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<Scope> {
        const { entity } = await this.save(undefined, data, actor);

        return entity;
    }

    async update(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<Scope> {
        const { entity } = await this.save(idOrName, data, actor, { updateOnly: true });

        return entity;
    }

    async save(
        idOrName: string | undefined,
        data: Record<string, any>,
        actor: ActorContext,
        options: { updateOnly?: boolean } = {},
    ): Promise<{
        entity: Scope,
        created: boolean
    }> {
        let group: string;

        let entity: Scope | null | undefined;

        if (idOrName) {
            // A realm key that does not resolve is refused: dropping the
            // predicate would address a row of whichever realm holds the
            // name. Resolved once, before the id and the name lookup.
            const realm = typeof data.realmId === 'string' ?
                await this.realmRepository.resolveOrFail(data.realmId) :
                undefined;

            if (realm) {
                // a realm named by a (possibly uuid-shaped) name is stored by its id
                data.realmId = realm.id;
            }

            entity = await findOneByIdOrNameKey(idOrName, this.repository, async (key) => {
                const where: Record<string, any> = { ...key };

                if (realm) {
                    return await this.repository.findOneBy({ ...where, realmId: realm.id });
                }

                // No realm value means global on create, so a name key
                // without one addresses the global row. A UUID key names
                // one specific row and needs no realm.
                if (!where.id) {
                    where.realmId = null;
                }

                return await this.repository.findOneBy(where);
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
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.SCOPE_UPDATE });
            group = ValidatorGroup.UPDATE;
        } else {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.SCOPE_CREATE });
            group = ValidatorGroup.CREATE;
        }

        const validated = await this.validator.run(data, { group });

        await this.repository.validateRelations(validated);

        if (entity) {
            await this.evaluateUpdate(
                actor,
                PermissionName.SCOPE_UPDATE,
                entity,
                { ...entity, ...validated },
                { realm: (row) => row.realmId },
            );

            await this.repository.checkUniqueness(validated, entity);

            entity = this.repository.merge(entity, validated);
            await this.repository.save(entity);

            return {
                entity,
                created: false,
            };
        }

        validated.realmId = validated.realmId ?? null;

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.SCOPE_CREATE,
            realm: validated.realmId ?? null,
            data: { [BuiltInPolicyType.ATTRIBUTES]: validated },
        });

        await this.repository.checkUniqueness(validated);

        entity = this.repository.create(validated);
        await this.repository.save(entity);

        return {
            entity,
            created: true,
        };
    }

    async delete(
        id: string,
        actor: ActorContext,
    ): Promise<Scope> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.SCOPE_DELETE });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.SCOPE_DELETE,
            realm: entity.realmId,
            data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
        });

        const { id: entityId } = entity;

        await this.repository.remove(entity);
        entity.id = entityId;

        return entity;
    }
}
