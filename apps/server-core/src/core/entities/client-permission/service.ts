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
import { ClientPermissionValidator, PermissionName } from '@authup/core-kit';
import type { ClientPermission, Permission } from '@authup/core-kit';
import type { IIdentityPermissionProvider } from '../../identity/permission/types.ts';
import { authorizePermissionJunctionCreate, authorizePermissionJunctionUpdate } from '../../identity/permission/junction-grant.ts';
import type { ActorContext } from '@authup/server-kit';
import type { IEntityRepository } from 'repoly';
import { assertPolicyReachableByOwner } from '../policy/ownership.ts';
import { JunctionService } from '../junction-owner/index.ts';
import type { IClientPermissionRepository, IClientPermissionService } from './types.ts';
import { clientPermissionSchema } from './schema.ts';

export type ClientPermissionServiceContext = {
    repository: IClientPermissionRepository;
    permissionRepository: IEntityRepository<Permission>;
    identityPermissionProvider: IIdentityPermissionProvider;
};

export class ClientPermissionService extends JunctionService<ClientPermission, IClientPermissionRepository> implements IClientPermissionService {
    protected permissionRepository: IEntityRepository<Permission>;

    protected identityPermissionProvider: IIdentityPermissionProvider;

    protected validator: ClientPermissionValidator;

    constructor(ctx: ClientPermissionServiceContext) {
        super({
            repository: ctx.repository,
            schema: clientPermissionSchema,
            ownerRealmKey: 'clientRealmId',
            readPermissionNames: [
                PermissionName.CLIENT_PERMISSION_READ,
                PermissionName.CLIENT_PERMISSION_CREATE,
                PermissionName.CLIENT_PERMISSION_UPDATE,
                PermissionName.CLIENT_PERMISSION_DELETE,
            ],
            deletePermissionName: PermissionName.CLIENT_PERMISSION_DELETE,
            definition: {
                key: 'permissionId',
                relation: 'permission',
                repository: ctx.permissionRepository,
            },
        });
        this.permissionRepository = ctx.permissionRepository;
        this.identityPermissionProvider = ctx.identityPermissionProvider;
        this.validator = new ClientPermissionValidator();
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<ClientPermission> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CLIENT_PERMISSION_CREATE });

        const validated = await this.validator.run(data, { group: ValidatorGroup.CREATE });

        await this.repository.validateRelations(validated);

        assertPolicyReachableByOwner(validated.policy, validated.permission?.clientId ?? null);

        const existing = await this.repository.findOneBy({
            clientId: validated.clientId,
            permissionId: validated.permissionId,
        });

        if (existing) {
            throw new EntityConflictError({ entity: 'client-permission' });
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

        if (validated.client) {
            validated.clientRealmId = validated.client.realmId;
        }

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.CLIENT_PERMISSION_CREATE,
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
    ): Promise<ClientPermission> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CLIENT_PERMISSION_UPDATE });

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
            PermissionName.CLIENT_PERMISSION_UPDATE,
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
