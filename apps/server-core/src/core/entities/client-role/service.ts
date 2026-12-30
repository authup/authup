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
import { ClientRoleValidator, PermissionName } from '@authup/core-kit';
import type { ClientRole, Role } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { IEntityRepository } from 'repoly';
import { JunctionService } from '../junction-owner/index.ts';
import { assertRoleGrantable } from '../../identity/permission/junction-grant.ts';
import type { IIdentityPermissionProvider } from '../../identity/permission/types.ts';
import type { IClientRoleRepository, IClientRoleService } from './types.ts';
import { clientRoleSchema } from './schema.ts';

export type ClientRoleServiceContext = {
    repository: IClientRoleRepository;
    roleRepository: IEntityRepository<Role>;
    identityPermissionProvider: IIdentityPermissionProvider;
};

export class ClientRoleService extends JunctionService<ClientRole, IClientRoleRepository> implements IClientRoleService {
    protected identityPermissionProvider: IIdentityPermissionProvider;

    protected validator: ClientRoleValidator;

    constructor(ctx: ClientRoleServiceContext) {
        super({
            repository: ctx.repository,
            schema: clientRoleSchema,
            ownerRealmKey: 'clientRealmId',
            readPermissionNames: [
                PermissionName.CLIENT_ROLE_READ,
                PermissionName.CLIENT_ROLE_CREATE,
                PermissionName.CLIENT_ROLE_UPDATE,
                PermissionName.CLIENT_ROLE_DELETE,
            ],
            deletePermissionName: PermissionName.CLIENT_ROLE_DELETE,
            definition: {
                key: 'roleId',
                relation: 'role',
                repository: ctx.roleRepository,
            },
        });
        this.identityPermissionProvider = ctx.identityPermissionProvider;
        this.validator = new ClientRoleValidator();
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<ClientRole> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CLIENT_ROLE_CREATE });

        const validated = await this.validator.run(data, { group: ValidatorGroup.CREATE });

        await this.repository.validateRelations(validated);

        const existing = await this.repository.findOneBy({
            roleId: validated.roleId,
            clientId: validated.clientId,
        });

        if (existing) {
            throw new EntityConflictError({ entity: 'client-role' });
        }

        if (validated.role) {
            validated.roleRealmId = validated.role.realmId;
        }

        if (validated.client) {
            validated.clientRealmId = validated.client.realmId;
        }

        if (validated.role) {
            await assertRoleGrantable(this.identityPermissionProvider, await this.getActorGrants(actor), validated.roleId, actor);
        }

        // Stamp the owner (client) realm so the realmScope factor gates cross-realm writes.
        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.CLIENT_ROLE_CREATE,
            realm: this.junctionResourceRealm(validated),
            client: this.junctionOwner(validated),
            data: { [BuiltInPolicyType.ATTRIBUTES]: this.junctionAttributes(validated) },
        });

        let entity = this.repository.create(validated);

        entity = await this.repository.save(entity);

        return entity;
    }
}
