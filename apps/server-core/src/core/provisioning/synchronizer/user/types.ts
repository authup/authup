/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    IClientRepository,
    IPermissionRepository,
    IRoleRepository,
    IUserPermissionRepository,
    IUserRepository,
    IUserRoleRepository,
} from '../../../entities/index.ts';
import type { ISessionManager } from '../../../authentication/session/types.ts';
import type { IPathRepository } from '../../../entities/path/types.ts';

export type UserProvisioningSynchronizerContext = {
    userRepository: IUserRepository,
    userRoleRepository: IUserRoleRepository,
    userPermissionRepository: IUserPermissionRepository,

    clientRepository: IClientRepository,
    roleRepository: IRoleRepository,
    permissionRepository: IPermissionRepository,

    /**
     * Resolves the folder an entry names through `relations.path` or
     * `relations.globalPath`, creating the missing chain; without it such a
     * declaration fails the boot.
     */
    pathRepository?: IPathRepository,
    /**
     * Ends the sessions of an existing user whose password a pass rewrites;
     * without it they outlive the password they were opened with.
     */
    sessionManager?: ISessionManager,
};
