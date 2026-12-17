/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import type { Realm } from '@authup/core-kit';
import type { ClientProvisioningEntity } from '../client/index.ts';
import type { PathProvisioningEntity } from '../path/index.ts';
import type { PermissionProvisioningEntity } from '../permission/index.ts';
import type { PolicyProvisioningEntity } from '../policy/index.ts';
import type { RoleProvisioningEntity } from '../role/index.ts';
import type { ScopeProvisioningEntity } from '../scope/index.ts';
import type { TrustAnchorProvisioningEntity } from '../trust-anchor/index.ts';
import type { BaseProvisioningEntity } from '../types.ts';
import type { UserProvisioningEntity } from '../user/index.ts';

export type RealmProvisioningRelations = {
    users?: UserProvisioningEntity[],

    clients?: ClientProvisioningEntity[]

    // Create Roles for Realm
    roles?: RoleProvisioningEntity[],

    scopes?: ScopeProvisioningEntity[],

    // Folders the realm's users and clients are filed under
    paths?: PathProvisioningEntity[],

    // Create Policies for Realm
    policies?: PolicyProvisioningEntity[],

    // Create Permissions for Realm
    permissions?: PermissionProvisioningEntity[],

    // Trusted CAs the certificate identities of the clients name
    trustAnchors?: TrustAnchorProvisioningEntity[],
};

export type RealmProvisioningEntity = BaseProvisioningEntity<Realm> & {
    attributes: Partial<Realm>

    relations?: RealmProvisioningRelations
};
