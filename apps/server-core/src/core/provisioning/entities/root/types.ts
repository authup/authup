/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PathProvisioningEntity } from '../path/index.ts';
import type { PermissionProvisioningEntity } from '../permission/index.ts';
import type { PolicyProvisioningEntity } from '../policy/index.ts';
import type { RealmProvisioningEntity } from '../realm/index.ts';
import type { RoleProvisioningEntity } from '../role/index.ts';
import type { ScopeProvisioningEntity } from '../scope/index.ts';
import type { BaseProvisioningEntity } from '../types.ts';

export type RootProvisioningEntity = BaseProvisioningEntity & {
    /**
     * Create or update global folders
     */
    paths?: PathProvisioningEntity[],

    /**
     * Create or update system policies
     */
    policies?: PolicyProvisioningEntity[],

    /**
     * Create or update realms
     */
    realms?: RealmProvisioningEntity[],

    /**
     * Create or update global roles
     */
    roles?: RoleProvisioningEntity[],

    /**
     * Create or update global permissions
     */
    permissions?: PermissionProvisioningEntity[],

    /**
     * Create or update global scopes
     */
    scopes?: ScopeProvisioningEntity[],
};
