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
import {
    PermissionName,
    RolePermissionValidator,
} from '@authup/core-kit';
import type { Permission, Role, RolePermission } from '@authup/core-kit';
import type { IIdentityPermissionProvider } from '../../identity/permission/types.ts';
import { authorizePermissionJunctionCreate, authorizePermissionJunctionUpdate } from '../../identity/permission/junction-grant.ts';
import type { ActorContext } from '@authup/server-kit';
import type { IEntityRepository } from 'repoly';
import { assertPolicyReachableByOwner } from '../policy/ownership.ts';
import { JunctionService } from '../junction-owner/index.ts';
import type { IRolePermissionRepository, IRolePermissionService } from './types.ts';
import { rolePermissionSchema } from './schema.ts';

export type RolePermissionServiceContext = {
    repository: IRolePermissionRepository;
    roleRepository: IEntityRepository<Role>;
    permissionRepository: IEntityRepository<Permission>;
    identityPermissionProvider: IIdentityPermissionProvider;
};

export class RolePermissionService extends JunctionService<RolePermission, IRolePermissionRepository> implements IRolePermissionService {
    protected permissionRepository: IEntityRepository<Permission>;

    protected identityPermissionProvider: IIdentityPermissionProvider;

    protected validator: RolePermissionValidator;

    constructor(ctx: RolePermissionServiceContext) {
        super({
            repository: ctx.repository,
            schema: rolePermissionSchema,
            ownerRealmKey: 'roleRealmId',
            readPermissionNames: [
                PermissionName.ROLE_PERMISSION_READ,
                PermissionName.ROLE_PERMISSION_CREATE,
                PermissionName.ROLE_PERMISSION_UPDATE,
                PermissionName.ROLE_PERMISSION_DELETE,
            ],
            deletePermissionName: PermissionName.ROLE_PERMISSION_DELETE,
            definition: {
                key: 'roleId',
                relation: 'role',
                repository: ctx.roleRepository,
            },
        });
        this.permissionRepository = ctx.permissionRepository;
        this.identityPermissionProvider = ctx.identityPermissionProvider;
        this.validator = new RolePermissionValidator();
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<RolePermission> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.ROLE_PERMISSION_CREATE });

        const validated = await this.validator.run(data, { group: ValidatorGroup.CREATE });

        await this.repository.validateRelations(validated);

        assertPolicyReachableByOwner(validated.policy, validated.permission?.clientId ?? null);

        const existing = await this.repository.findOneBy({
            roleId: validated.roleId,
            permissionId: validated.permissionId,
        });

        if (existing) {
            throw new EntityConflictError({ entity: 'role-permission' });
        }

        if (validated.permission) {
            validated.permissionRealmId = validated.permission.realmId;

            // Q4: the superset gate runs uniformly — no ROLE_ADMIN_NAME bypass.
            await authorizePermissionJunctionCreate({
                provider: this.identityPermissionProvider,
                grants: await this.getActorGrants(actor),
                actor,
                permission: validated.permission,
            }, validated);
        }

        if (validated.role) {
            validated.roleRealmId = validated.role.realmId;
        }

        // The owner (role) realm is the record realm, so the realmScope factor
        // gates this junction write against the actor's reach (no cross-realm).
        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.ROLE_PERMISSION_CREATE,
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
    ): Promise<RolePermission> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.ROLE_PERMISSION_UPDATE });

        const entity = await this.findOneOrFail(id);

        const validated = await this.validator.run(data, { group: ValidatorGroup.UPDATE });

        // Resolve the actor's grant for this junction's permission (the existing entity only
        // carries scalar FKs — load the permission relation to derive it).
        const permission = await this.permissionRepository.findOneById(entity.permissionId);

        // No actor identity (system context) is not realm-gated here; the operation is still
        // authorized by the evaluate() below.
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

        const owners = await this.loadJunctionOwners(entity);
        const current = this.junctionAttributes(entity);
        const merged = this.repository.merge(entity, updateData);

        await this.evaluateUpdate(
            actor,
            PermissionName.ROLE_PERMISSION_UPDATE,
            current,
            this.junctionAttributes(merged),
            {
                realm: (row) => this.junctionResourceRealm(row),
                client: (row) => this.junctionOwner(row, owners) ?? null,
            },
        );

        return this.repository.save(merged);
    }
}
