/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IRealmRepository } from '../../../entities/index.ts';
import type { ScopeProvisioningEntity } from '../../entities/index.ts';
import type { ClientProvisioningEntity } from '../../entities/client/index.ts';
import type { PathProvisioningEntity } from '../../entities/path/index.ts';
import type { PermissionProvisioningEntity } from '../../entities/permission/index.ts';
import type { RoleProvisioningEntity } from '../../entities/role/index.ts';
import type { TrustAnchorProvisioningEntity } from '../../entities/trust-anchor/index.ts';
import type { UserProvisioningEntity } from '../../entities/user/index.ts';
import type { IProvisioningSynchronizer } from '../../types.ts';
import type { PolicyProvisioningSynchronizer } from '../policy/module.ts';

export type RealmProvisioningSynchronizerContext = {
    repository: IRealmRepository,

    clientSynchronizer: IProvisioningSynchronizer<ClientProvisioningEntity>,
    roleSynchronizer: IProvisioningSynchronizer<RoleProvisioningEntity>,
    policySynchronizer?: Pick<PolicyProvisioningSynchronizer, 'synchronizeOwned'>,
    permissionSynchronizer: IProvisioningSynchronizer<PermissionProvisioningEntity>,
    userSynchronizer: IProvisioningSynchronizer<UserProvisioningEntity>,
    scopeSynchronizer: IProvisioningSynchronizer<ScopeProvisioningEntity>,
    pathSynchronizer: IProvisioningSynchronizer<PathProvisioningEntity>,
    trustAnchorSynchronizer: IProvisioningSynchronizer<TrustAnchorProvisioningEntity>,
};
