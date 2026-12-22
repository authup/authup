/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ScopedQuery } from '@authup/access';
import {
    BuiltInPolicyType,
    evaluateRecord,
    evaluateRecordOneOf,
    reachesRecordOneOf,
    scopeQuery,
} from '@authup/access';
import type { IQuery } from '@rapiq/core';
import { ValidatorGroup, isUUID } from '@authup/kit';
import { EntityNotFoundError, ValidationError } from '@authup/errors';
import {
    PermissionName,
    ROLE_ADMIN_NAME,
    RoleValidator,
} from '@authup/core-kit';
import type { Role } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import type { ClientOwnedReadOptions, IClientRepository } from '../client/types.ts';
import { assertPathAssignable } from '../path/helpers.ts';
import type { IPathRepository } from '../path/types.ts';
import type { IRealmRepository } from '../realm/types.ts';
import { AbstractEntityService } from '@authup/server-kit';
import type { IRoleRepository, IRoleService } from './types.ts';
import { applyOwningClientRealm, findClientOwnedRowByKey, findClientOwnedRowForSave } from '../client/owner-realm.ts';
import {
    decodeQuery,
    readResponseAttributeNames,
    trimReachCheckFields,
    widenToSchema,
} from '../../query/index.ts';
import { roleSchema } from './schema.ts';

export type RoleServiceContext = {
    repository: IRoleRepository;
    realmRepository: IRealmRepository;
    clientRepository: IClientRepository;
    /**
     * Optional so a caller that never writes a `pathId` needs no folder
     * repository. A supplied `pathId` without it is refused, never accepted
     * unchecked.
     */
    pathRepository?: IPathRepository;
};

const PERMISSION_NAMES = [
    PermissionName.ROLE_READ,
    PermissionName.ROLE_UPDATE,
    PermissionName.ROLE_DELETE,
];

export class RoleService extends AbstractEntityService implements IRoleService {
    protected repository: IRoleRepository;

    protected realmRepository: IRealmRepository;

    protected clientRepository: IClientRepository;

    protected pathRepository?: IPathRepository;

    protected validator: RoleValidator;

    constructor(ctx: RoleServiceContext) {
        super();
        this.repository = ctx.repository;
        this.realmRepository = ctx.realmRepository;
        this.clientRepository = ctx.clientRepository;
        this.pathRepository = ctx.pathRepository;
        this.validator = new RoleValidator();
    }

    async scopeRead(query: IQuery, actor: ActorContext): Promise<ScopedQuery> {
        return scopeQuery(query, actor.permissionEvaluator, {
            names: PERMISSION_NAMES,
            widen: widenToSchema(roleSchema),
            clientAttributeName: 'clientId',
        });
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<Role>> {
        const parsed = await decodeQuery(query, { schema: roleSchema, actor });

        // the list's gate, shared with the entity's statistic (scopeRead):
        // a reach that lowers runs as WHERE, so pagination and totals stay
        // exact; a non-expressible policy falls back to the per-row loop below
        const scope = await this.scopeRead(parsed, actor);
        const { data: entities, meta } = await this.repository.findMany(scope.query);

        if (!scope.post) {
            return { data: entities, meta };
        }

        const data: Role[] = [];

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

        trimReachCheckFields(data, scope.query);

        return {
            data,
            meta,
        };
    }

    async getOne(
        idOrName: string,
        actor: ActorContext,
        options: ClientOwnedReadOptions = {},
    ): Promise<Role> {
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

        return entity;
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<Role> {
        const { entity } = await this.save(undefined, data, actor);

        return entity;
    }

    async update(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<Role> {
        const { entity } = await this.save(idOrName, data, actor, { updateOnly: true });

        return entity;
    }

    async save(
        idOrName: string | undefined,
        data: Record<string, any>,
        actor: ActorContext,
        options: { updateOnly?: boolean } = {},
    ): Promise<{
        entity: Role,
        created: boolean
    }> {
        let group: string;

        let entity: Role | null | undefined;

        if (idOrName) {
            entity = await findClientOwnedRowForSave(idOrName, data, {
                repository: this.repository,
                realmRepository: this.realmRepository,
                actor,
                permissionNames: [
                    PermissionName.ROLE_CREATE,
                    PermissionName.ROLE_UPDATE,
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
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.ROLE_UPDATE });
            group = ValidatorGroup.UPDATE;
        } else {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.ROLE_CREATE });
            group = ValidatorGroup.CREATE;
        }

        const validated = await this.validator.run(data, { group });

        await this.repository.validateJoinColumns(validated);

        if (entity) {
            await this.evaluateUpdate(
                actor,
                PermissionName.ROLE_UPDATE,
                { ...entity },
                {
                    ...entity,
                    ...validated,
                },
                {
                    realm: (row) => row.realmId,
                    owner: (row) => row.clientId ?? null,
                },
            );

            if (validated.pathId) {
                await assertPathAssignable(this.pathRepository, validated.pathId, entity.realmId);
            }

            entity = this.repository.merge(entity, validated);
            await this.repository.checkUniqueness(validated, entity);
            await this.repository.save(entity);

            return {
                entity,
                created: false,
            };
        }

        // The create gate runs before a realm mismatch is reported: a caller
        // that may not create in the owning client's realm learns nothing
        // about that realm, whatever realmId it sent.
        const realm = validated.client ?
            validated.client.realmId :
            validated.realmId ?? null;

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.ROLE_CREATE,
            realm,
            owner: validated.clientId ?? null,
            data: { [BuiltInPolicyType.ATTRIBUTES]: { ...validated, realmId: realm } },
        });

        applyOwningClientRealm(validated);
        validated.realmId = validated.realmId ?? null;

        if (validated.pathId) {
            await assertPathAssignable(this.pathRepository, validated.pathId, validated.realmId);
        }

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
    ): Promise<Role> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.ROLE_DELETE });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        if (entity.name === ROLE_ADMIN_NAME) {
            throw new ValidationError('The default admin role can not be deleted.');
        }

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.ROLE_DELETE,
            realm: entity.realmId,
            owner: entity.clientId ?? null,
            data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
        });

        const { id: entityId } = entity;

        await this.repository.remove(entity);
        entity.id = entityId;

        return entity;
    }
}
