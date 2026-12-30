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
import { PermissionName, UserRoleValidator } from '@authup/core-kit';
import type { Role, UserRole } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { IEntityRepository } from 'repoly';
import { JunctionService } from '../junction-owner/index.ts';
import { assertRoleGrantable } from '../../identity/permission/junction-grant.ts';
import type { IIdentityPermissionProvider } from '../../identity/permission/types.ts';
import type { IUserRoleRepository, IUserRoleService } from './types.ts';
import { userRoleSchema } from './schema.ts';

export type UserRoleServiceContext = {
    repository: IUserRoleRepository;
    roleRepository: IEntityRepository<Role>;
    identityPermissionProvider: IIdentityPermissionProvider;
};

export class UserRoleService extends JunctionService<UserRole, IUserRoleRepository> implements IUserRoleService {
    protected identityPermissionProvider: IIdentityPermissionProvider;

    protected validator: UserRoleValidator;

    constructor(ctx: UserRoleServiceContext) {
        super({
            repository: ctx.repository,
            schema: userRoleSchema,
            ownerRealmKey: 'userRealmId',
            readPermissionNames: [
                PermissionName.USER_ROLE_READ,
                PermissionName.USER_ROLE_CREATE,
                PermissionName.USER_ROLE_UPDATE,
                PermissionName.USER_ROLE_DELETE,
            ],
            deletePermissionName: PermissionName.USER_ROLE_DELETE,
            definition: {
                key: 'roleId',
                relation: 'role',
                repository: ctx.roleRepository,
            },
        });
        this.identityPermissionProvider = ctx.identityPermissionProvider;
        this.validator = new UserRoleValidator();
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<UserRole> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_ROLE_CREATE });

        const validated = await this.validator.run(data, { group: ValidatorGroup.CREATE });

        await this.repository.validateRelations(validated);

        const existing = await this.repository.findOneBy({
            roleId: validated.roleId,
            userId: validated.userId,
        });

        if (existing) {
            throw new EntityConflictError({ entity: 'user-role' });
        }

        if (validated.role) {
            validated.roleRealmId = validated.role.realmId;
        }

        if (validated.user) {
            validated.userRealmId = validated.user.realmId;
        }

        if (validated.role) {
            await assertRoleGrantable(this.identityPermissionProvider, await this.getActorGrants(actor), validated.roleId, actor);
        }

        // Stamp the owner (user) realm so the realmScope factor gates cross-realm writes.
        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.USER_ROLE_CREATE,
            realm: this.junctionResourceRealm(validated),
            client: this.junctionOwner(validated),
            data: { [BuiltInPolicyType.ATTRIBUTES]: this.junctionAttributes(validated) },
        });

        let entity = this.repository.create(validated);

        entity = await this.repository.save(entity);

        return entity;
    }
}
