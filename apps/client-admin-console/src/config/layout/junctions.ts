/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType, PermissionName } from '@authup/core-kit';
import type { AssignedJunction, JunctionDefinition } from './types.ts';

/** The assigned-only views, by junction type. */
export const JunctionDefinitions: Record<AssignedJunction, JunctionDefinition> = {
    [EntityType.USER_ROLE]: {
        junction: EntityType.USER_ROLE,
        ownerKey: 'userId',
        targetKey: 'roleId',
        target: EntityType.ROLE,
        targetRelation: 'role',
        createPermission: PermissionName.USER_ROLE_CREATE,
        deletePermission: PermissionName.USER_ROLE_DELETE,
    },
    [EntityType.USER_PERMISSION]: {
        junction: EntityType.USER_PERMISSION,
        ownerKey: 'userId',
        targetKey: 'permissionId',
        target: EntityType.PERMISSION,
        targetRelation: 'permission',
        createPermission: PermissionName.USER_PERMISSION_CREATE,
        deletePermission: PermissionName.USER_PERMISSION_DELETE,
    },
};
