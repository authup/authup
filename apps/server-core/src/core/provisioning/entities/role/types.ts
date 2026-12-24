/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import type { RealmScope } from '@authup/access';
import type { Role } from '@authup/core-kit';
import type { PathProvisioningRelations } from '../path/index.ts';
import type { BaseProvisioningEntity } from '../types.ts';

export type RoleProvisioningRelations = PathProvisioningRelations & {
    /**
     * Assign role to global permissions
     */
    globalPermissions?: string[],

    /**
     * Exclude these permission names from globalPermissions wildcard resolution.
     */
    globalPermissionsExcluded?: string[],

    /**
     * Narrow the `*` wildcard of globalPermissions to the global permissions
     * the provisioning data declares, so a permission created through the API
     * is bound only when it is named.
     */
    globalPermissionsDeclaredOnly?: boolean,

    /**
     * Default realmScope (own | ownOrNull | any) to stamp on each
     * role-permission junction entry. Realm reach is a coarse, actor-relative
     * enum on the junction (not a policy).
     */
    globalPermissionsRealmScope?: RealmScope,

    /**
     * Per-permission realmScope overrides. Maps a realmScope value to the
     * permission names that should use that scope instead of the default.
     */
    globalPermissionsRealmScopeOverrides?: Partial<Record<RealmScope, string[]>>,

    /**
     * Name of a global policy stamped as `policyId` on every role-permission
     * row generated from globalPermissions.
     */
    globalPermissionsPolicy?: string,

    /**
     * Assign role to realm permissions.
     */
    realmPermissions?: string[],

    /**
     * Assign role to permissions owned by clients of the same realm.
     * Key = client name, value = permission names.
     */
    clientPermissions?: Record<string, string[]>,
};

export type RoleProvisioningEntity = BaseProvisioningEntity<Role> & {
    attributes: Partial<Role>,
    relations?: RoleProvisioningRelations
};
