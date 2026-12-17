/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import type { Client } from '@authup/core-kit';
import type { ClientCertificateIdentityProvisioningEntity } from '../client-certificate-identity/index.ts';
import type { ClientTokenExchangeCapabilityProvisioningEntity } from '../client-token-exchange-capability/index.ts';
import type { PolicyProvisioningEntity } from '../policy/index.ts';
import type { PermissionProvisioningEntity } from '../permission/index.ts';
import type { RoleProvisioningEntity } from '../role/index.ts';
import type { BaseProvisioningEntity } from '../types.ts';

export type ClientProvisioningRelations = {
    /**
     * File the client under the folder with this full path. The folder and
     * its missing parents are created when the path does not exist yet.
     */
    path?: string,

    /**
     * Create or update policies owned by the client.
     */
    policies?: PolicyProvisioningEntity[],

    /**
     * Create or update permissions for client.
     */
    permissions?: PermissionProvisioningEntity[],

    /**
     * Assign client to realm permissions.
     */
    realmPermissions?: string[],

    /**
     * Assign client to global permissions.
     */
    globalPermissions?: string[],

    /**
     * Assign client to permissions owned by clients of the same realm.
     * Key = client name, value = permission names.
     */
    clientPermissions?: Record<string, string[]>,

    // ------------------------------------------

    /**
     * Create or update roles for client.
     */
    roles?: RoleProvisioningEntity[],

    /**
     * Assign client to roles of same realm.
     */
    realmRoles?: string[],

    /**
     * Assign client to global roles.
     */
    globalRoles?: string[],

    /**
     * Assign client to roles owned by clients of the same realm.
     * Key = client name, value = role names.
     */
    clientRoles?: Record<string, string[]>,

    // ------------------------------------------

    /**
     * Assign client to scopes of same realm.
     */
    realmScopes?: string[],

    /**
     * Assign client to global scopes.
     */
    globalScopes?: string[],

    // ------------------------------------------

    /**
     * Create, update or remove the token exchange capabilities of the client.
     */
    tokenExchangeCapabilities?: ClientTokenExchangeCapabilityProvisioningEntity[],

    // ------------------------------------------

    /**
     * Create or remove the certificate identities of the client.
     */
    certificateIdentities?: ClientCertificateIdentityProvisioningEntity[],
};

export type ClientProvisioningEntity = BaseProvisioningEntity<Client> & {
    attributes: Partial<Client>,

    relations?: ClientProvisioningRelations
};
