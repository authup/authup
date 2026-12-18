/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    IClientPermissionRepository,
    IClientRepository,
    IClientRoleRepository,
    IClientScopeRepository,
    IPermissionRepository,
    IPolicyRepository,
    IRoleRepository,
    IScopeRepository,
} from '../../../entities/index.ts';
import type { IPathRepository } from '../../../entities/path/types.ts';
import type { ClientCertificateIdentityProvisioningEntity } from '../../entities/client-certificate-identity/index.ts';
import type { ClientTokenExchangeCapabilityProvisioningEntity } from '../../entities/client-token-exchange-capability/index.ts';
import type { PermissionProvisioningEntity } from '../../entities/permission/index.ts';
import type { RoleProvisioningEntity } from '../../entities/role/index.ts';
import type { IProvisioningSynchronizer } from '../../types.ts';
import type { PolicyProvisioningSynchronizer } from '../policy/module.ts';
import type { IRealmCipher } from '../../../key/types.ts';

export type ClientProvisioningSynchronizerContext = {
    clientRepository: IClientRepository,
    clientRoleRepository: IClientRoleRepository,
    clientPermissionRepository: IClientPermissionRepository,
    clientScopeRepository: IClientScopeRepository,

    roleRepository: IRoleRepository,
    permissionRepository: IPermissionRepository,
    scopeRepository: IScopeRepository,

    /**
     * Removes the policies an `absent` client owns, and detaches its access
     * gate, before the client row; without it such a client is removed
     * alone, which its own access policy refuses.
     */
    policyRepository?: IPolicyRepository,

    roleSynchronizer: IProvisioningSynchronizer<RoleProvisioningEntity>,
    policySynchronizer?: Pick<PolicyProvisioningSynchronizer, 'synchronizeOwned'>,
    permissionSynchronizer: IProvisioningSynchronizer<PermissionProvisioningEntity>,
    certificateIdentitySynchronizer: IProvisioningSynchronizer<ClientCertificateIdentityProvisioningEntity>,
    tokenExchangeCapabilitySynchronizer: IProvisioningSynchronizer<ClientTokenExchangeCapabilityProvisioningEntity>,

    /**
     * Resolves the folder an entry names through `relations.path` or
     * `relations.globalPath`, creating the missing chain; without it such a
     * declaration fails the boot.
     */
    pathRepository?: IPathRepository,

    /**
     * Encrypts a file-declared secret stored in encrypted mode under the
     * client realm's enc key; without it such a declaration fails the boot.
     */
    cipher?: IRealmCipher,
};
