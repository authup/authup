/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    PermissionName,
    PermissionValidator,
    ROLE_ADMIN_NAME,
    ROLE_REALM_ADMIN_NAME,
    SystemPolicyName,
} from '@authup/core-kit';
import type { ScopeQueryOptions, ScopedQuery } from '@authup/access';
import {
    BuiltInPolicyType,
    RealmScope,
    evaluateRecord,
    evaluateRecordOneOf,
    isPermissionAttributesError,
    omitRecordAttributes,
    readScoped,
    scopeQuery,
} from '@authup/access';
import type { IQuery } from '@rapiq/core';
import { ValidatorGroup, isPropertySet, isUUID } from '@authup/kit';
import { AuthupError, EntityNotFoundError, ValidationError } from '@authup/errors';
import type { Permission, RolePermission } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import type { IPermissionPolicyRepository } from '../permission-policy/types.ts';
import type { IPolicyRepository } from '../policy/types.ts';
import { isRealmReachable } from '../realm/helpers.ts';
import type { ClientOwnedReadOptions, IClientRepository } from '../client/types.ts';
import { assertPathAssignable } from '../path/helpers.ts';
import type { IPathRepository } from '../path/types.ts';
import type { IRealmRepository } from '../realm/types.ts';
import type { IRoleRepository } from '../role/types.ts';
import type { IRolePermissionRepository } from '../role-permission/types.ts';
import { AbstractEntityService } from '@authup/server-kit';
import type { IPermissionRepository, IPermissionService } from './types.ts';
import { applyOwningClientRealm, findClientOwnedRowByKey, findClientOwnedRowForSave } from '../client/owner-realm.ts';
import {
    decodeQuery,
    readRecordAttributeNames,
    readRequestAttributeNames,
    trimReachCheckFields,
    widenToSchema,
} from '../../query/index.ts';
import { permissionSchema } from './schema.ts';
import { REALM_ADMIN_EXCLUDED_PERMISSIONS, REALM_ADMIN_OWN_REACH_PERMISSIONS } from './constants.ts';

export type PermissionServiceContext = {
    repository: IPermissionRepository;
    realmRepository: IRealmRepository;
    clientRepository: IClientRepository;
    /**
     * Optional so a caller that never writes a `pathId` needs no folder
     * repository. A supplied `pathId` without it is refused, never accepted
     * unchecked.
     */
    pathRepository?: IPathRepository;
    roleRepository: IRoleRepository;
    rolePermissionRepository: IRolePermissionRepository;
    policyRepository: IPolicyRepository;
    permissionPolicyRepository: IPermissionPolicyRepository;
};

const PERMISSION_NAMES = [
    PermissionName.PERMISSION_READ,
    PermissionName.PERMISSION_UPDATE,
    PermissionName.PERMISSION_DELETE,
];

const READ_SCOPE: ScopeQueryOptions = {
    names: PERMISSION_NAMES,
    widen: widenToSchema(permissionSchema),
    schema: permissionSchema,
    clientAttributeName: 'clientId',
};

export class PermissionService extends AbstractEntityService implements IPermissionService {
    protected repository: IPermissionRepository;

    protected realmRepository: IRealmRepository;

    protected clientRepository: IClientRepository;

    protected pathRepository?: IPathRepository;

    protected roleRepository: IRoleRepository;

    protected rolePermissionRepository: IRolePermissionRepository;

    protected policyRepository: IPolicyRepository;

    protected permissionPolicyRepository: IPermissionPolicyRepository;

    protected validator: PermissionValidator;

    constructor(ctx: PermissionServiceContext) {
        super();
        this.repository = ctx.repository;
        this.realmRepository = ctx.realmRepository;
        this.clientRepository = ctx.clientRepository;
        this.pathRepository = ctx.pathRepository;
        this.roleRepository = ctx.roleRepository;
        this.rolePermissionRepository = ctx.rolePermissionRepository;
        this.policyRepository = ctx.policyRepository;
        this.permissionPolicyRepository = ctx.permissionPolicyRepository;
        this.validator = new PermissionValidator();
    }

    async scopeRead(query: IQuery, actor: ActorContext): Promise<ScopedQuery> {
        return scopeQuery(query, actor.permissionEvaluator, READ_SCOPE);
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<Permission>> {
        // the gate is shared with the entity's statistic (scopeRead): a reach
        // that lowers runs as WHERE, so pagination and totals stay exact
        return readScoped(await decodeQuery(query, { schema: permissionSchema, actor }), actor.permissionEvaluator, {
            ...READ_SCOPE,
            execute: (scoped) => this.repository.findMany(scoped),
            recordTarget: (row, scope) => ({
                realm: row.realmId,
                client: row.clientId ?? null,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: row,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRequestAttributeNames(row, permissionSchema, scope.query),
                },
            }),
            finish: (rows, scope) => trimReachCheckFields(rows, scope.query),
        });
    }

    async getOne(
        idOrName: string,
        actor: ActorContext,
        options: ClientOwnedReadOptions = {},
    ): Promise<Permission> {
        await actor.permissionEvaluator.preEvaluateOneOf({ name: PERMISSION_NAMES });

        const row = await findClientOwnedRowByKey(idOrName, {
            repository: this.repository,
            realmRepository: this.realmRepository,
            clientRepository: this.clientRepository,
        }, options);
        let entity = row ? await this.repository.findOneById(row.id) : null;

        if (!entity) {
            throw new EntityNotFoundError();
        }

        try {
            await evaluateRecordOneOf(actor.permissionEvaluator, {
                name: PERMISSION_NAMES,
                realm: entity.realmId,
                client: entity.clientId ?? null,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: entity,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRecordAttributeNames(entity, permissionSchema),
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
    ): Promise<Permission> {
        const { entity } = await this.save(undefined, data, actor);

        return entity;
    }

    async update(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<Permission> {
        const { entity } = await this.save(idOrName, data, actor, { updateOnly: true });

        return entity;
    }

    async save(
        idOrName: string | undefined,
        data: Record<string, any>,
        actor: ActorContext,
        options: { updateOnly?: boolean } = {},
    ): Promise<{
        entity: Permission,
        created: boolean
    }> {
        let group: string;

        let entity: Permission | null | undefined;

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
            group = ValidatorGroup.UPDATE;
        } else {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.PERMISSION_CREATE });
            group = ValidatorGroup.CREATE;
        }

        const validated = await this.validator.run(data, { group });

        await this.repository.validateRelations(validated);

        if (entity) {
            if (
                entity.builtIn &&
                isPropertySet(validated, 'name') &&
                entity.name !== validated.name
            ) {
                throw new ValidationError('The name of a built-in permission can not be changed.');
            }

            await this.evaluateUpdate(
                actor,
                PermissionName.PERMISSION_UPDATE,
                entity,
                { ...entity, ...validated },
                {
                    realm: (row) => row.realmId,
                    client: (row) => row.clientId ?? null,
                },
            );

            if (validated.pathId) {
                await assertPathAssignable(this.pathRepository, validated.pathId, entity.realmId);
            }

            await this.repository.checkUniqueness(validated, entity);

            entity = this.repository.merge(entity, validated);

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
            name: PermissionName.PERMISSION_CREATE,
            realm,
            client: validated.clientId ?? null,
            data: { [BuiltInPolicyType.ATTRIBUTES]: { ...validated, realmId: realm } },
        });

        applyOwningClientRealm(validated);
        validated.realmId = validated.realmId ?? null;

        if (validated.pathId) {
            await assertPathAssignable(this.pathRepository, validated.pathId, validated.realmId);
        }

        await this.repository.checkUniqueness(validated);

        entity = this.repository.create(validated);
        entity = await this.repository.save(entity);

        // The permission row is now committed, but its security wiring — the
        // admin/realm_admin grants and the system.default binding — is written
        // through separate repositories with no shared transaction. A failure
        // partway through would strand the permission bound by system.default
        // yet held by nobody, which the uniform member gate on
        // POST /role-permissions then makes permanently un-grantable (#3303).
        // Two safeguards:
        //   1. Establish the grants BEFORE binding system.default, so even an
        //      un-compensated interruption (a hard process crash) cannot produce
        //      the bound-but-ungranted strand — at worst a benign, still-grantable
        //      permission that lacks its baseline policy.
        //   2. On any thrown failure, remove the just-created permission — its
        //      CASCADE foreign keys drop any partial junction/binding rows — and
        //      rethrow so the caller sees the failure instead of a stale record.
        try {
            await this.assignToAdminRole(entity);
            await this.assignToRealmAdminRoles(entity);
            await this.assignDefaultPolicy(entity);
        } catch (e) {
            await this.repository.remove(entity).catch(() => { /* best-effort rollback */ });

            throw e;
        }

        return {
            entity,
            created: true,
        };
    }

    async delete(
        id: string,
        actor: ActorContext,
    ): Promise<Permission> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.PERMISSION_DELETE });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        if (entity.builtIn) {
            throw new ValidationError('A built-in permission can not be deleted.');
        }

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.PERMISSION_DELETE,
            realm: entity.realmId,
            client: entity.clientId ?? null,
            data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
        });

        const { id: entityId } = entity;

        await this.repository.remove(entity);
        entity.id = entityId;

        return entity;
    }

    /**
     * Assign the system.default policy to a newly created permission.
     * This ensures all permissions are evaluated with the baseline security
     * policy (identity, permission-binding, realm-match) by default.
     */
    private async assignDefaultPolicy(permission: Permission): Promise<void> {
        const defaultPolicy = await this.policyRepository.findOneBy({
            name: SystemPolicyName.DEFAULT,
            realmId: null,
            clientId: null,
        });

        if (!defaultPolicy) {
            throw new AuthupError(`The ${SystemPolicyName.DEFAULT} policy is not provisioned. Cannot create permissions without the default security policy.`);
        }

        const existing = await this.permissionPolicyRepository.findOneBy({
            permissionId: permission.id,
            policyId: defaultPolicy.id,
        });

        if (existing) {
            return;
        }

        const entry = this.permissionPolicyRepository.create({
            permissionId: permission.id,
            permissionRealmId: permission.realmId,
            policyId: defaultPolicy.id,
            policyRealmId: defaultPolicy.realmId,
        });

        await this.permissionPolicyRepository.save(entry);
    }

    /**
     * Assign a newly created permission to the global admin role.
     * The admin role receives every permission without policy restrictions.
     *
     * Throws when the admin role is not provisioned: without an admin grant the
     * permission is bound by `system.default` yet held by nobody, and the uniform
     * member gate on junction creation makes it permanently un-grantable (even by
     * admin). Fail loud so the stranded state is surfaced instead of swallowed.
     */
    private async assignToAdminRole(permission: Permission): Promise<void> {
        // the global row: a realm or a client may hold a role of the same name
        const adminRole = await this.roleRepository.findOneBy({
            name: ROLE_ADMIN_NAME,
            realmId: null,
            clientId: null,
        });

        if (!adminRole) {
            throw new AuthupError(`The ${ROLE_ADMIN_NAME} role is not provisioned. Cannot grant the created permission to the administrator role.`);
        }

        const existing = await this.rolePermissionRepository.findOneBy({
            roleId: adminRole.id,
            permissionId: permission.id,
        });

        if (existing) {
            return;
        }

        const entry = this.rolePermissionRepository.create({
            roleId: adminRole.id,
            roleRealmId: adminRole.realmId,
            permissionId: permission.id,
            permissionRealmId: permission.realmId,
            // Global admin: unrestricted realm reach.
            realmScope: RealmScope.ANY,
        });

        await this.rolePermissionRepository.save(entry);
    }

    /**
     * Assign a newly created permission to all matching realm_admin roles.
     *
     * Uses differentiated realmScope on the junction:
     * - CUD on global-capable entity types → own (strictly own realm)
     * - Everything else → ownOrNull (own realm + null/global resources)
     *
     * Eligible permissions:
     * - Built-in authup permissions (global) — assigned to all realm_admin roles
     * - Realm-scoped permissions — assigned to the realm_admin in the matching realm
     *
     * Excluded:
     * - Everything in REALM_ADMIN_EXCLUDED_PERMISSIONS (realm CRUD and the
     *   client token exchange capability permissions)
     * - Custom global permissions (non-built-in with realmId: null)
     */
    private async assignToRealmAdminRoles(permission: Permission): Promise<void> {
        if (REALM_ADMIN_EXCLUDED_PERMISSIONS.includes(permission.name)) {
            return;
        }

        const isBuiltIn = (Object.values(PermissionName) as string[]).includes(permission.name);

        if (!isBuiltIn && !permission.realmId) {
            return;
        }

        const realmScope = REALM_ADMIN_OWN_REACH_PERMISSIONS.includes(permission.name) ?
            RealmScope.OWN :
            RealmScope.OWN_OR_NULL;

        const realmAdminRoles = await this.roleRepository.findManyBy({ name: ROLE_REALM_ADMIN_NAME, clientId: null });
        const entries: RolePermission[] = [];

        for (const role of realmAdminRoles) {
            if (!isRealmReachable(permission.realmId, role.realmId)) {
                continue;
            }

            const existing = await this.rolePermissionRepository.findOneBy({
                roleId: role.id,
                permissionId: permission.id,
            });

            if (existing) {
                continue;
            }

            entries.push(this.rolePermissionRepository.create({
                roleId: role.id,
                roleRealmId: role.realmId,
                permissionId: permission.id,
                permissionRealmId: permission.realmId,
                realmScope,
            }));
        }

        await this.rolePermissionRepository.saveMany(entries);
    }
}
