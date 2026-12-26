/*
 * Copyright (c) 2026.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

import {
    ClientAuthMethod,
    ClientTokenBindingMethod,
    PermissionName,
    REALM_MASTER_NAME,
    ROLE_ADMIN_NAME,
    ROLE_CLIENT_ADMIN_NAME,
    ROLE_REALM_ADMIN_NAME,
    ScopeName,
    SystemPolicyName,
    buildUserFakeEmail,
} from '@authup/core-kit';
import { BuiltInPolicyType, RealmScope } from '@authup/access';
import { DecisionStrategy } from '@authup/kit';
import type {
    Client,
    Permission,
    Role,
    Scope,
    User,
} from '@authup/core-kit';
import type { IContainer } from 'eldin';
import type { Config } from '../../../config/index.ts';
import { ConfigInjectionKey } from '../../../config/index.ts';
import type { PermissionProvisioningEntity } from '../../../../../core/provisioning/entities/permission/index.ts';
import type { PolicyProvisioningEntity } from '../../../../../core/provisioning/entities/policy/index.ts';
import type { RealmProvisioningEntity } from '../../../../../core/provisioning/entities/realm/index.ts';
import type { RoleProvisioningEntity } from '../../../../../core/provisioning/entities/role/index.ts';
import type { RootProvisioningEntity } from '../../../../../core/provisioning/entities/root/index.ts';
import type { ScopeProvisioningEntity } from '../../../../../core/provisioning/entities/scope/index.ts';
import type { ProvisioningEntityStrategy } from '../../../../../core/provisioning/strategy/index.ts';
import { ProvisioningEntityStrategyType } from '../../../../../core/provisioning/strategy/index.ts';
import type { IProvisioningSource } from '../../../../../core/provisioning/types.ts';
import {
    REALM_ADMIN_EXCLUDED_PERMISSIONS,
    REALM_ADMIN_OWN_REACH_PERMISSIONS,
} from '../../../../../core/entities/permission/constants.ts';

export class DefaultProvisioningSource implements IProvisioningSource {
    buildPolicies(): PolicyProvisioningEntity[] {
        return [
            {
                attributes: {
                    name: SystemPolicyName.DEFAULT,
                    type: BuiltInPolicyType.COMPOSITE,
                    builtIn: true,
                    realmId: null,
                },
                extraAttributes: { decisionStrategy: DecisionStrategy.UNANIMOUS },
                children: [
                    {
                        attributes: {
                            name: SystemPolicyName.IDENTITY,
                            type: BuiltInPolicyType.IDENTITY,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                    {
                        attributes: {
                            name: SystemPolicyName.PERMISSION_BINDING,
                            type: BuiltInPolicyType.PERMISSION_BINDING,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                ],
            },
            {
                attributes: {
                    name: SystemPolicyName.CLIENT_OWNED,
                    type: BuiltInPolicyType.CLIENT_MATCH,
                    builtIn: true,
                    realmId: null,
                },
            },
            // Self-manage policies use ATTRIBUTE_NAMES + invert: true (denylist).
            // Each `names` entry is what self-edit must REJECT; everything else
            // is permitted. New columns added to the entity are self-editable
            // by default — extend the denylist when adding admin-only state.
            {
                attributes: {
                    name: SystemPolicyName.CLIENT_NAMES_SELF_MANAGE,
                    type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                    invert: true,
                    builtIn: true,
                    realmId: null,
                },
                extraAttributes: {
                    names: [
                        // FK + lifecycle
                        'active',
                        'realmId',
                        // Where a client is filed is an organizational
                        // decision of whoever administers the realm.
                        'pathId',
                        // Security-critical: a self-edit must not change the
                        // client's authentication/binding method (changing the
                        // auth method may clear its secret) or downgrade the
                        // secret-storage format
                        // (which would persist the secret in plaintext).
                        'authMethod',
                        'tokenBindingMethod',
                        'secretHashed',
                        'secretEncrypted',
                        // Admission controls: which grants a client may use
                        // and who may obtain a token for it are the
                        // operator's decision.
                        'grantTypes',
                        'accessPolicyId',
                    ],
                },
            },
            {
                attributes: {
                    name: SystemPolicyName.USER_NAMES_SELF_MANAGE,
                    type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                    invert: true,
                    builtIn: true,
                    realmId: null,
                },
                extraAttributes: {
                    names: [
                        'active',
                        'nameLocked',
                        'status',
                        'statusMessage',
                        'realmId',
                        // Where a user is filed is an organizational
                        // decision of whoever administers the realm.
                        'pathId',
                        // A self-edit must not assert its own address is
                        // verified — that is the whole point of the claim.
                        'emailVerified',
                        // Custom attributes stay admin-written until definitions exist (#4038).
                        'attributes',
                    ],
                },
            },
        ];
    }

    buildPermissions(): PermissionProvisioningEntity[] {
        const policiesByPermission: Partial<Record<string, string[]>> = {
            [PermissionName.CLIENT_SELF_MANAGE]: [SystemPolicyName.DEFAULT, SystemPolicyName.CLIENT_NAMES_SELF_MANAGE],
            [PermissionName.USER_SELF_MANAGE]: [SystemPolicyName.DEFAULT, SystemPolicyName.USER_NAMES_SELF_MANAGE],
        };

        return Object.values(PermissionName)
            .map((name) => {
                const entity: PermissionProvisioningEntity = {
                    strategy: {
                        type: ProvisioningEntityStrategyType.MERGE,
                        attributes: ['builtIn'] as (keyof Permission)[],
                    },
                    attributes: {
                        name,
                        builtIn: true,
                    },
                };

                const policies = policiesByPermission[name];

                if (policies) {
                    entity.relations = { policies };
                }

                return entity;
            });
    }

    buildScopes(): ScopeProvisioningEntity[] {
        return Object.values(ScopeName)
            .map((name) => ({
                strategy: {
                    type: ProvisioningEntityStrategyType.MERGE,
                    attributes: ['builtIn'] as (keyof Scope)[],
                },
                attributes: {
                    name,
                    builtIn: true,
                },
            }));
    }

    buildRoles(): RoleProvisioningEntity[] {
        return [
            {
                strategy: {
                    type: ProvisioningEntityStrategyType.MERGE,
                    attributes: ['builtIn'] as (keyof Role)[],
                },
                attributes: {
                    name: ROLE_ADMIN_NAME,
                    builtIn: true,
                },
                relations: {
                    globalPermissions: ['*'],
                    // Global admin: unrestricted realm reach (any realm + null/global).
                    globalPermissionsRealmScope: RealmScope.ANY,
                },
            },
            {
                strategy: {
                    type: ProvisioningEntityStrategyType.MERGE,
                    attributes: ['builtIn'] as (keyof Role)[],
                },
                attributes: {
                    name: ROLE_REALM_ADMIN_NAME,
                    builtIn: true,
                },
                relations: {
                    globalPermissions: ['*'],
                    // a global permission created through the API is bound by
                    // whoever creates it, never by a later boot (#4191)
                    globalPermissionsDeclaredOnly: true,
                    globalPermissionsExcluded: REALM_ADMIN_EXCLUDED_PERMISSIONS,
                    // realm_admin: own realm + null/global by default (so it can
                    // read/assign global building blocks), but strictly own-realm for
                    // direct entity CUD (cannot create/modify global entities).
                    globalPermissionsRealmScope: RealmScope.OWN_OR_NULL,
                    globalPermissionsRealmScopeOverrides: { [RealmScope.OWN]: REALM_ADMIN_OWN_REACH_PERMISSIONS },
                },
            },
            {
                strategy: {
                    type: ProvisioningEntityStrategyType.MERGE,
                    attributes: ['builtIn'] as (keyof Role)[],
                },
                attributes: {
                    name: ROLE_CLIENT_ADMIN_NAME,
                    builtIn: true,
                },
                relations: {
                    globalPermissions: [
                        PermissionName.PERMISSION_CREATE,
                        PermissionName.PERMISSION_READ,
                        PermissionName.PERMISSION_UPDATE,
                        PermissionName.PERMISSION_DELETE,
                        PermissionName.ROLE_CREATE,
                        PermissionName.ROLE_READ,
                        PermissionName.ROLE_UPDATE,
                        PermissionName.ROLE_DELETE,
                        PermissionName.ROLE_PERMISSION_CREATE,
                        PermissionName.ROLE_PERMISSION_READ,
                        PermissionName.ROLE_PERMISSION_UPDATE,
                        PermissionName.ROLE_PERMISSION_DELETE,
                        PermissionName.USER_PERMISSION_CREATE,
                        PermissionName.USER_PERMISSION_READ,
                        PermissionName.USER_PERMISSION_UPDATE,
                        PermissionName.USER_PERMISSION_DELETE,
                        PermissionName.USER_ROLE_CREATE,
                        PermissionName.USER_ROLE_READ,
                        PermissionName.USER_ROLE_UPDATE,
                        PermissionName.USER_ROLE_DELETE,
                        PermissionName.CLIENT_PERMISSION_CREATE,
                        PermissionName.CLIENT_PERMISSION_READ,
                        PermissionName.CLIENT_PERMISSION_UPDATE,
                        PermissionName.CLIENT_PERMISSION_DELETE,
                        PermissionName.CLIENT_ROLE_CREATE,
                        PermissionName.CLIENT_ROLE_READ,
                        PermissionName.CLIENT_ROLE_UPDATE,
                        PermissionName.CLIENT_ROLE_DELETE,
                    ],
                    globalPermissionsRealmScope: RealmScope.OWN,
                    globalPermissionsPolicy: SystemPolicyName.CLIENT_OWNED,
                },
            },
        ];
    }

    async buildRealms(config: Config): Promise<RealmProvisioningEntity[]> {
        const masterRealm : RealmProvisioningEntity = {
            strategy: {
                type: ProvisioningEntityStrategyType.MERGE,
                attributes: ['builtIn'],
            },
            attributes: {
                name: REALM_MASTER_NAME,
                builtIn: true,
            },
            relations: {},
        };


        // Disabling the admin is re-asserted on every boot, enabling is not:
        // an admin deactivated through the API stays deactivated.
        const userAttributes : (keyof User)[] = [
            ...(config.userAdminPasswordReset ? ['password' as const] : []),
            ...(config.userAdminEnabled ? [] : ['active' as const]),
        ];

        let userStrategy : ProvisioningEntityStrategy<User> | undefined;

        if (userAttributes.length > 0) {
            userStrategy = {
                type: ProvisioningEntityStrategyType.MERGE,
                attributes: userAttributes,
            };
        }

        masterRealm.relations = masterRealm.relations || {};
        masterRealm.relations.users = [
            {
                strategy: userStrategy,
                attributes: {
                    name: 'admin',
                    // the configured value as it is: the synchronizer hashes
                    // it, and leaves a password the stored hash already
                    // stands for unwritten, so a reset repeated on every boot
                    // is a write only when the password changed
                    password: config.userAdminPassword,
                    email: buildUserFakeEmail('admin'),
                    active: config.userAdminEnabled,
                },
                relations: { globalRoles: [ROLE_ADMIN_NAME] },
            },
        ];

        // `active` follows `clientSystemEnabled` on every boot, in both
        // directions: the flag is the operator's switch for the client, so
        // flipping it must reach a row an earlier boot created.
        const clientStrategy : ProvisioningEntityStrategy<Client> = {
            type: ProvisioningEntityStrategyType.MERGE,
            attributes: [
                'builtIn',
                'authMethod',
                'tokenBindingMethod',
                'active',
                ...(config.clientSystemSecretReset ? ['secret' as const, 'secretHashed' as const, 'secretEncrypted' as const] : []),
            ],
        };

        masterRealm.relations = masterRealm.relations || {};
        masterRealm.relations.clients = [
            {
                strategy: clientStrategy,
                attributes: {
                    builtIn: true,
                    authMethod: ClientAuthMethod.SECRET,
                    tokenBindingMethod: ClientTokenBindingMethod.NONE,
                    name: 'system',
                    secret: config.clientSystemSecret,
                    // both flags spelled: the reset MERGE picks them by name,
                    // and an undefined pick leaves a stale flag in place.
                    secretHashed: false,
                    secretEncrypted: false,
                    active: config.clientSystemEnabled,
                },
                relations: { globalRoles: [ROLE_ADMIN_NAME] },
            },
        ];

        return [masterRealm];
    }

    async load(container: IContainer): Promise<RootProvisioningEntity> {
        const config = container.resolve(ConfigInjectionKey);

        return {
            policies: this.buildPolicies(),
            permissions: this.buildPermissions(),
            scopes: this.buildScopes(),
            roles: this.buildRoles(),
            realms: await this.buildRealms(config),
        };
    }
}
