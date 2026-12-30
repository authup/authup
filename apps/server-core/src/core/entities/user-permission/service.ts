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
} from '@authup/access';
import { EntityConflictError, EntityNotFoundError } from '@authup/errors';
import { ValidatorGroup } from '@authup/kit';
import { PermissionName, UserPermissionValidator } from '@authup/core-kit';
import type { Permission, UserPermission } from '@authup/core-kit';
import type { IIdentityPermissionProvider } from '../../identity/permission/types.ts';
import {
    authorizePermissionJunctionCreate,
    authorizePermissionJunctionUpdate,
} from '../../identity/permission/junction-grant.ts';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult, IEntityRepository } from 'repoly';
import { JunctionEntityService } from '@authup/server-kit';
import { assertPolicyReachableByOwner } from '../policy/ownership.ts';
import { loadJunctionOwners, readJunctionCollection, readJunctionOwner } from '../junction-owner/index.ts';
import type { JunctionDefinition, JunctionOwners } from '../junction-owner/index.ts';
import type { IUserPermissionRepository, IUserPermissionService } from './types.ts';
import { userPermissionSchema } from './schema.ts';

const READ_PERMISSION_NAMES = [
    PermissionName.USER_PERMISSION_READ,
    PermissionName.USER_PERMISSION_CREATE,
    PermissionName.USER_PERMISSION_UPDATE,
    PermissionName.USER_PERMISSION_DELETE,
];

export type UserPermissionServiceContext = {
    repository: IUserPermissionRepository;
    permissionRepository: IEntityRepository<Permission>;
    identityPermissionProvider: IIdentityPermissionProvider;
};

export class UserPermissionService extends JunctionEntityService implements IUserPermissionService {
    protected readonly ownerRealm = { key: 'userRealmId' } as const;

    protected readonly definition: JunctionDefinition;

    protected repository: IUserPermissionRepository;

    protected permissionRepository: IEntityRepository<Permission>;

    protected identityPermissionProvider: IIdentityPermissionProvider;

    protected validator: UserPermissionValidator;

    constructor(ctx: UserPermissionServiceContext) {
        super();
        this.repository = ctx.repository;
        this.definition = {
            key: 'permissionId',
            relation: 'permission',
            repository: ctx.permissionRepository,
        };
        this.permissionRepository = ctx.permissionRepository;
        this.identityPermissionProvider = ctx.identityPermissionProvider;
        this.validator = new UserPermissionValidator();
    }

    protected junctionOwner(row: Record<string, any>, owners?: JunctionOwners): string | null {
        return readJunctionOwner(row, this.definition, owners);
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<UserPermission>> {
        return readJunctionCollection<UserPermission>(query, actor, {
            names: READ_PERMISSION_NAMES,
            schema: userPermissionSchema,
            repository: this.repository,
            ownerRealmKey: this.ownerRealm.key,
            definition: this.definition,
            realm: (row) => this.junctionResourceRealm(row),
            attributes: (row) => this.junctionAttributes(row),
        });
    }

    async getOne(
        id: string,
        actor: ActorContext,
    ): Promise<UserPermission> {
        await actor.permissionEvaluator.preEvaluateOneOf({ name: READ_PERMISSION_NAMES });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        await evaluateRecordOneOf(actor.permissionEvaluator, {
            name: READ_PERMISSION_NAMES,
            realm: this.junctionResourceRealm(entity),
            client: this.junctionOwner(entity, await loadJunctionOwners([entity], this.definition)),
            data: { [BuiltInPolicyType.ATTRIBUTES]: this.junctionAttributes(entity) },
        });

        return entity;
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<UserPermission> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_PERMISSION_CREATE });

        const validated = await this.validator.run(data, { group: ValidatorGroup.CREATE });

        await this.repository.validateRelations(validated);

        assertPolicyReachableByOwner(validated.policy, validated.permission?.clientId ?? null);

        const existing = await this.repository.findOneBy({
            permissionId: validated.permissionId,
            userId: validated.userId,
        });

        if (existing) {
            throw new EntityConflictError({ entity: 'user-permission' });
        }

        if (validated.permission) {
            validated.permissionRealmId = validated.permission.realmId;

            await authorizePermissionJunctionCreate({
                provider: this.identityPermissionProvider,
                grants: await this.getActorGrants(actor),
                actor,
                permission: validated.permission,
            }, validated);
        }

        if (validated.user) {
            validated.userRealmId = validated.user.realmId;
        }

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.USER_PERMISSION_CREATE,
            realm: this.junctionResourceRealm(validated),
            client: this.junctionOwner(validated),
            data: { [BuiltInPolicyType.ATTRIBUTES]: this.junctionAttributes(validated) },
        });

        let entity = this.repository.create(validated);

        entity = await this.repository.save(entity);

        return entity;
    }

    async update(
        id: string,
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<UserPermission> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_PERMISSION_UPDATE });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        const validated = await this.validator.run(data, { group: ValidatorGroup.UPDATE });

        const permission = await this.permissionRepository.findOneById(entity.permissionId);

        const updateData = await authorizePermissionJunctionUpdate({
            provider: this.identityPermissionProvider,
            grants: await this.getActorGrants(actor),
            actor,
            permission,
        }, validated, entity.realmScope);

        await this.repository.validateRelations(updateData);

        if (updateData.policyId && updateData.policyId !== entity.policyId) {
            assertPolicyReachableByOwner(updateData.policy, permission?.clientId ?? null);
        }

        const current = this.junctionAttributes(entity);
        const merged = this.repository.merge(entity, updateData);

        await this.evaluateUpdate(
            actor,
            PermissionName.USER_PERMISSION_UPDATE,
            current,
            this.junctionAttributes(merged),
            {
                realm: (row) => this.junctionResourceRealm(row),
                client: () => permission?.clientId ?? null,
            },
        );

        return this.repository.save(merged);
    }

    async delete(
        id: string,
        actor: ActorContext,
    ): Promise<UserPermission> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_PERMISSION_DELETE });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.USER_PERMISSION_DELETE,
            realm: this.junctionResourceRealm(entity),
            client: this.junctionOwner(entity, await loadJunctionOwners([entity], this.definition)),
            data: { [BuiltInPolicyType.ATTRIBUTES]: this.junctionAttributes(entity) },
        });

        const { id: entityId } = entity;

        await this.repository.remove(entity);
        entity.id = entityId;

        return entity;
    }
}
