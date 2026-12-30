/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    BuiltInPolicyType,
    evaluateRecord,
} from '@authup/access';
import { EntityConflictError } from '@authup/errors';
import { ValidatorGroup } from '@authup/kit';
import { PermissionName, UserPermissionValidator } from '@authup/core-kit';
import type { Permission, UserPermission } from '@authup/core-kit';
import type { IIdentityPermissionProvider } from '../../identity/permission/types.ts';
import {
    authorizePermissionJunctionCreate,
    authorizePermissionJunctionUpdate,
} from '../../identity/permission/junction-grant.ts';
import type { ActorContext } from '@authup/server-kit';
import type { IEntityRepository } from 'repoly';
import { assertPolicyReachableByOwner } from '../policy/ownership.ts';
import { JunctionService } from '../junction-owner/index.ts';
import type { IUserPermissionRepository, IUserPermissionService } from './types.ts';
import { userPermissionSchema } from './schema.ts';

export type UserPermissionServiceContext = {
    repository: IUserPermissionRepository;
    permissionRepository: IEntityRepository<Permission>;
    identityPermissionProvider: IIdentityPermissionProvider;
};

export class UserPermissionService extends JunctionService<UserPermission, IUserPermissionRepository> implements IUserPermissionService {
    protected permissionRepository: IEntityRepository<Permission>;

    protected identityPermissionProvider: IIdentityPermissionProvider;

    protected validator: UserPermissionValidator;

    constructor(ctx: UserPermissionServiceContext) {
        super({
            repository: ctx.repository,
            schema: userPermissionSchema,
            ownerRealmKey: 'userRealmId',
            readPermissionNames: [
                PermissionName.USER_PERMISSION_READ,
                PermissionName.USER_PERMISSION_CREATE,
                PermissionName.USER_PERMISSION_UPDATE,
                PermissionName.USER_PERMISSION_DELETE,
            ],
            deletePermissionName: PermissionName.USER_PERMISSION_DELETE,
            definition: {
                key: 'permissionId',
                relation: 'permission',
                repository: ctx.permissionRepository,
            },
        });
        this.permissionRepository = ctx.permissionRepository;
        this.identityPermissionProvider = ctx.identityPermissionProvider;
        this.validator = new UserPermissionValidator();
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

        const entity = await this.findOneOrFail(id);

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
}
