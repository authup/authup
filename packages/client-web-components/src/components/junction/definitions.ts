/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType, PermissionName } from '@authup/core-kit';
import type { JunctionDefinition } from './types.ts';

/* The list read set of each target service (`getMany`), the server's include and dotted-key gate. */
const ROLE_READ_PERMISSIONS = [PermissionName.ROLE_READ, PermissionName.ROLE_UPDATE, PermissionName.ROLE_DELETE];
const PERMISSION_READ_PERMISSIONS = [PermissionName.PERMISSION_READ, PermissionName.PERMISSION_UPDATE, PermissionName.PERMISSION_DELETE];
const SCOPE_READ_PERMISSIONS = [PermissionName.SCOPE_READ, PermissionName.SCOPE_UPDATE, PermissionName.SCOPE_DELETE];
const USER_READ_PERMISSIONS = [PermissionName.USER_READ, PermissionName.USER_UPDATE, PermissionName.USER_DELETE];
const CLIENT_READ_PERMISSIONS = [PermissionName.CLIENT_READ, PermissionName.CLIENT_UPDATE, PermissionName.CLIENT_DELETE];

/*
 * The assigned-only views: `<OWNER>_<TARGET>` lists what an owner is assigned,
 * so a junction both sides list has two (USER_ROLE for a user, ROLE_USER for a role).
 */

export const USER_ROLE_JUNCTION : JunctionDefinition = {
    junction: EntityType.USER_ROLE,
    ownerKey: 'userId',
    targetKey: 'roleId',
    target: EntityType.ROLE,
    targetReadPermissions: ROLE_READ_PERMISSIONS,
    targetRelation: 'role',
    createPermission: PermissionName.USER_ROLE_CREATE,
    deletePermission: PermissionName.USER_ROLE_DELETE,
};

export const USER_PERMISSION_JUNCTION : JunctionDefinition = {
    junction: EntityType.USER_PERMISSION,
    ownerKey: 'userId',
    targetKey: 'permissionId',
    target: EntityType.PERMISSION,
    targetReadPermissions: PERMISSION_READ_PERMISSIONS,
    targetRelation: 'permission',
    rowAction: 'policyBinding',
    createPermission: PermissionName.USER_PERMISSION_CREATE,
    deletePermission: PermissionName.USER_PERMISSION_DELETE,
};

export const CLIENT_ROLE_JUNCTION : JunctionDefinition = {
    junction: EntityType.CLIENT_ROLE,
    ownerKey: 'clientId',
    targetKey: 'roleId',
    target: EntityType.ROLE,
    targetReadPermissions: ROLE_READ_PERMISSIONS,
    targetRelation: 'role',
    createPermission: PermissionName.CLIENT_ROLE_CREATE,
    deletePermission: PermissionName.CLIENT_ROLE_DELETE,
};

export const CLIENT_PERMISSION_JUNCTION : JunctionDefinition = {
    junction: EntityType.CLIENT_PERMISSION,
    ownerKey: 'clientId',
    targetKey: 'permissionId',
    target: EntityType.PERMISSION,
    targetReadPermissions: PERMISSION_READ_PERMISSIONS,
    targetRelation: 'permission',
    rowAction: 'policyBinding',
    createPermission: PermissionName.CLIENT_PERMISSION_CREATE,
    deletePermission: PermissionName.CLIENT_PERMISSION_DELETE,
};

export const CLIENT_SCOPE_JUNCTION : JunctionDefinition = {
    junction: EntityType.CLIENT_SCOPE,
    ownerKey: 'clientId',
    targetKey: 'scopeId',
    target: EntityType.SCOPE,
    targetReadPermissions: SCOPE_READ_PERMISSIONS,
    targetRelation: 'scope',
    createPermission: PermissionName.CLIENT_SCOPE_CREATE,
    deletePermission: PermissionName.CLIENT_SCOPE_DELETE,
};

export const ROLE_PERMISSION_JUNCTION : JunctionDefinition = {
    junction: EntityType.ROLE_PERMISSION,
    ownerKey: 'roleId',
    targetKey: 'permissionId',
    target: EntityType.PERMISSION,
    targetReadPermissions: PERMISSION_READ_PERMISSIONS,
    targetRelation: 'permission',
    rowAction: 'policyBinding',
    createPermission: PermissionName.ROLE_PERMISSION_CREATE,
    deletePermission: PermissionName.ROLE_PERMISSION_DELETE,
};

export const PERMISSION_POLICY_JUNCTION : JunctionDefinition = {
    junction: EntityType.PERMISSION_POLICY,
    ownerKey: 'permissionId',
    targetKey: 'policyId',
    target: EntityType.POLICY,
    targetReadPermissions: PERMISSION_READ_PERMISSIONS,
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
    targetReadPermissions: ROLE_READ_PERMISSIONS,
    targetRelation: 'role',
    createPermission: PermissionName.IDENTITY_PROVIDER_ROLE_CREATE,
    deletePermission: PermissionName.IDENTITY_PROVIDER_ROLE_DELETE,
};

export const ROLE_USER_JUNCTION : JunctionDefinition = {
    junction: EntityType.USER_ROLE,
    ownerKey: 'roleId',
    targetKey: 'userId',
    target: EntityType.USER,
    targetReadPermissions: USER_READ_PERMISSIONS,
    targetRelation: 'user',
    createPermission: PermissionName.USER_ROLE_CREATE,
    deletePermission: PermissionName.USER_ROLE_DELETE,
};

export const ROLE_CLIENT_JUNCTION : JunctionDefinition = {
    junction: EntityType.CLIENT_ROLE,
    ownerKey: 'roleId',
    targetKey: 'clientId',
    target: EntityType.CLIENT,
    targetReadPermissions: CLIENT_READ_PERMISSIONS,
    targetRelation: 'client',
    createPermission: PermissionName.CLIENT_ROLE_CREATE,
    deletePermission: PermissionName.CLIENT_ROLE_DELETE,
};

export const PERMISSION_ROLE_JUNCTION : JunctionDefinition = {
    junction: EntityType.ROLE_PERMISSION,
    ownerKey: 'permissionId',
    targetKey: 'roleId',
    target: EntityType.ROLE,
    targetReadPermissions: ROLE_READ_PERMISSIONS,
    targetRelation: 'role',
    rowAction: 'policyBinding',
    createPermission: PermissionName.ROLE_PERMISSION_CREATE,
    deletePermission: PermissionName.ROLE_PERMISSION_DELETE,
};

export const PERMISSION_USER_JUNCTION : JunctionDefinition = {
    junction: EntityType.USER_PERMISSION,
    ownerKey: 'permissionId',
    targetKey: 'userId',
    target: EntityType.USER,
    targetReadPermissions: USER_READ_PERMISSIONS,
    targetRelation: 'user',
    rowAction: 'policyBinding',
    createPermission: PermissionName.USER_PERMISSION_CREATE,
    deletePermission: PermissionName.USER_PERMISSION_DELETE,
};

export const PERMISSION_CLIENT_JUNCTION : JunctionDefinition = {
    junction: EntityType.CLIENT_PERMISSION,
    ownerKey: 'permissionId',
    targetKey: 'clientId',
    target: EntityType.CLIENT,
    targetReadPermissions: CLIENT_READ_PERMISSIONS,
    targetRelation: 'client',
    rowAction: 'policyBinding',
    createPermission: PermissionName.CLIENT_PERMISSION_CREATE,
    deletePermission: PermissionName.CLIENT_PERMISSION_DELETE,
};

export const SCOPE_CLIENT_JUNCTION : JunctionDefinition = {
    junction: EntityType.CLIENT_SCOPE,
    ownerKey: 'scopeId',
    targetKey: 'clientId',
    target: EntityType.CLIENT,
    targetReadPermissions: CLIENT_READ_PERMISSIONS,
    targetRelation: 'client',
    createPermission: PermissionName.CLIENT_SCOPE_CREATE,
    deletePermission: PermissionName.CLIENT_SCOPE_DELETE,
};
