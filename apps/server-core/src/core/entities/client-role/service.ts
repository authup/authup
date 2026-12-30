/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    BuiltInPolicyType,
    PermissionError,
    evaluateRecord,
    evaluateRecordOneOf,
} from '@authup/access';
import { EntityConflictError, EntityNotFoundError } from '@authup/errors';
import { ValidatorGroup } from '@authup/kit';
import { ClientRoleValidator, PermissionName } from '@authup/core-kit';
import type { ClientRole, Role } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult, IEntityRepository } from 'repoly';
import { JunctionEntityService } from '@authup/server-kit';
import { loadJunctionOwners, readJunctionCollection, readJunctionOwner } from '../junction-owner/index.ts';
import type { JunctionDefinition, JunctionOwners } from '../junction-owner/index.ts';
import type { IIdentityPermissionProvider } from '../../identity/permission/types.ts';
import type { IClientRoleRepository, IClientRoleService } from './types.ts';
import { clientRoleSchema } from './schema.ts';

const READ_PERMISSION_NAMES = [
    PermissionName.CLIENT_ROLE_READ,
    PermissionName.CLIENT_ROLE_CREATE,
    PermissionName.CLIENT_ROLE_UPDATE,
    PermissionName.CLIENT_ROLE_DELETE,
];

export type ClientRoleServiceContext = {
    repository: IClientRoleRepository;
    roleRepository: IEntityRepository<Role>;
    identityPermissionProvider: IIdentityPermissionProvider;
};

export class ClientRoleService extends JunctionEntityService implements IClientRoleService {
    protected readonly ownerRealm = { key: 'clientRealmId' } as const;

    protected readonly definition: JunctionDefinition;

    protected repository: IClientRoleRepository;

    protected identityPermissionProvider: IIdentityPermissionProvider;

    protected validator: ClientRoleValidator;

    constructor(ctx: ClientRoleServiceContext) {
        super();
        this.repository = ctx.repository;
        this.definition = {
            key: 'roleId',
            relation: 'role',
            repository: ctx.roleRepository,
        };
        this.identityPermissionProvider = ctx.identityPermissionProvider;
        this.validator = new ClientRoleValidator();
    }

    protected junctionOwner(row: Record<string, any>, owners?: JunctionOwners): string | null {
        return readJunctionOwner(row, this.definition, owners);
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<ClientRole>> {
        return readJunctionCollection<ClientRole>(query, actor, {
            names: READ_PERMISSION_NAMES,
            schema: clientRoleSchema,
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
    ): Promise<ClientRole> {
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

        if (validated.role && actor.identity) {
            const hasPermissions = await this.identityPermissionProvider.isSuperset(
                await this.getActorGrants(actor),
                await this.identityPermissionProvider.getFor({
                    type: 'role',
                    id: validated.roleId,
                }),
                actor,
            );

            if (!hasPermissions) {
                throw new PermissionError({ message: 'You don\'t own the required permissions.' });
            }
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

    async delete(
        id: string,
        actor: ActorContext,
    ): Promise<ClientRole> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CLIENT_ROLE_DELETE });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        // Stamp the owner (client) realm so the realmScope factor gates cross-realm writes.
        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.CLIENT_ROLE_DELETE,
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
