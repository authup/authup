/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType, PermissionName } from '@authup/core-kit';
import type { JunctionDefinition } from './types.ts';

/*
 * The assigned-only views: `<OWNER>_<TARGET>` lists what an owner is assigned,
 * so a junction both sides list has two (USER_ROLE for a user, ROLE_USER for a role).
 */

export const USER_ROLE_JUNCTION : JunctionDefinition = {
    junction: EntityType.USER_ROLE,
    ownerKey: 'userId',
    targetKey: 'roleId',
    target: EntityType.ROLE,
    targetRelation: 'role',
    createPermission: PermissionName.USER_ROLE_CREATE,
    deletePermission: PermissionName.USER_ROLE_DELETE,
};

export const USER_PERMISSION_JUNCTION : JunctionDefinition = {
    junction: EntityType.USER_PERMISSION,
    ownerKey: 'userId',
    targetKey: 'permissionId',
    target: EntityType.PERMISSION,
    targetRelation: 'permission',
    createPermission: PermissionName.USER_PERMISSION_CREATE,
    deletePermission: PermissionName.USER_PERMISSION_DELETE,
};

export const CLIENT_ROLE_JUNCTION : JunctionDefinition = {
    junction: EntityType.CLIENT_ROLE,
    ownerKey: 'clientId',
    targetKey: 'roleId',
    target: EntityType.ROLE,
    targetRelation: 'role',
    createPermission: PermissionName.CLIENT_ROLE_CREATE,
    deletePermission: PermissionName.CLIENT_ROLE_DELETE,
};

export const CLIENT_PERMISSION_JUNCTION : JunctionDefinition = {
    junction: EntityType.CLIENT_PERMISSION,
    ownerKey: 'clientId',
    targetKey: 'permissionId',
    target: EntityType.PERMISSION,
    targetRelation: 'permission',
    createPermission: PermissionName.CLIENT_PERMISSION_CREATE,
    deletePermission: PermissionName.CLIENT_PERMISSION_DELETE,
};

export const CLIENT_SCOPE_JUNCTION : JunctionDefinition = {
    junction: EntityType.CLIENT_SCOPE,
    ownerKey: 'clientId',
    targetKey: 'scopeId',
    target: EntityType.SCOPE,
    targetRelation: 'scope',
    createPermission: PermissionName.CLIENT_SCOPE_CREATE,
    deletePermission: PermissionName.CLIENT_SCOPE_DELETE,
};

export const ROLE_PERMISSION_JUNCTION : JunctionDefinition = {
    junction: EntityType.ROLE_PERMISSION,
    ownerKey: 'roleId',
    targetKey: 'permissionId',
    target: EntityType.PERMISSION,
    targetRelation: 'permission',
    createPermission: PermissionName.ROLE_PERMISSION_CREATE,
    deletePermission: PermissionName.ROLE_PERMISSION_DELETE,
};

export const PERMISSION_POLICY_JUNCTION : JunctionDefinition = {
    junction: EntityType.PERMISSION_POLICY,
    ownerKey: 'permissionId',
    targetKey: 'policyId',
    target: EntityType.POLICY,
    targetRelation: 'policy',
    // A composite policy's children are part of its tree, never bound on their own.
    targetFilters: { parentId: null },
    createPermission: PermissionName.PERMISSION_UPDATE,
    deletePermission: PermissionName.PERMISSION_UPDATE,
};

export const IDENTITY_PROVIDER_ROLE_MAPPING_JUNCTION : JunctionDefinition = {
    junction: EntityType.IDENTITY_PROVIDER_ROLE_MAPPING,
    ownerKey: 'providerId',
    targetKey: 'roleId',
    target: EntityType.ROLE,
    targetRelation: 'role',
    createPermission: PermissionName.IDENTITY_PROVIDER_ROLE_CREATE,
    deletePermission: PermissionName.IDENTITY_PROVIDER_ROLE_DELETE,
};

export const ROLE_USER_JUNCTION : JunctionDefinition = {
    junction: EntityType.USER_ROLE,
    ownerKey: 'roleId',
    targetKey: 'userId',
    target: EntityType.USER,
    targetRelation: 'user',
    createPermission: PermissionName.USER_ROLE_CREATE,
    deletePermission: PermissionName.USER_ROLE_DELETE,
};

export const ROLE_CLIENT_JUNCTION : JunctionDefinition = {
    junction: EntityType.CLIENT_ROLE,
    ownerKey: 'roleId',
    targetKey: 'clientId',
    target: EntityType.CLIENT,
    targetRelation: 'client',
    createPermission: PermissionName.CLIENT_ROLE_CREATE,
    deletePermission: PermissionName.CLIENT_ROLE_DELETE,
};

export const PERMISSION_ROLE_JUNCTION : JunctionDefinition = {
    junction: EntityType.ROLE_PERMISSION,
    ownerKey: 'permissionId',
    targetKey: 'roleId',
    target: EntityType.ROLE,
    targetRelation: 'role',
    createPermission: PermissionName.ROLE_PERMISSION_CREATE,
    deletePermission: PermissionName.ROLE_PERMISSION_DELETE,
};

export const PERMISSION_USER_JUNCTION : JunctionDefinition = {
    junction: EntityType.USER_PERMISSION,
    ownerKey: 'permissionId',
    targetKey: 'userId',
    target: EntityType.USER,
    targetRelation: 'user',
    createPermission: PermissionName.USER_PERMISSION_CREATE,
    deletePermission: PermissionName.USER_PERMISSION_DELETE,
};

export const PERMISSION_CLIENT_JUNCTION : JunctionDefinition = {
    junction: EntityType.CLIENT_PERMISSION,
    ownerKey: 'permissionId',
    targetKey: 'clientId',
    target: EntityType.CLIENT,
    targetRelation: 'client',
    createPermission: PermissionName.CLIENT_PERMISSION_CREATE,
    deletePermission: PermissionName.CLIENT_PERMISSION_DELETE,
};

export const SCOPE_CLIENT_JUNCTION : JunctionDefinition = {
    junction: EntityType.CLIENT_SCOPE,
    ownerKey: 'scopeId',
    targetKey: 'clientId',
    target: EntityType.CLIENT,
    targetRelation: 'client',
    createPermission: PermissionName.CLIENT_SCOPE_CREATE,
    deletePermission: PermissionName.CLIENT_SCOPE_DELETE,
};
