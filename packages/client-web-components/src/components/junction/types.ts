/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityType, PermissionName } from '@authup/core-kit';

/** The junction types an assigned-only view lists. */
export type JunctionEntityType = `${EntityType.USER_ROLE}` |
    `${EntityType.USER_PERMISSION}` |
    `${EntityType.CLIENT_ROLE}` |
    `${EntityType.CLIENT_PERMISSION}` |
    `${EntityType.CLIENT_SCOPE}` |
    `${EntityType.ROLE_PERMISSION}` |
    `${EntityType.PERMISSION_POLICY}` |
    `${EntityType.IDENTITY_PROVIDER_ROLE_MAPPING}`;

/**
 * A control an assigned-only view renders on each row besides Remove.
 * `policyBinding` edits a permission junction's policy and realm scope.
 */
export type JunctionRowAction = 'policyBinding';

/**
 * The junction an assigned-only view lists: the owner's rows with the other
 * side included. A junction both sides list has one definition per direction.
 */
export type JunctionDefinition = {
    junction: JunctionEntityType,
    ownerKey: string,
    targetKey: string,
    target: `${EntityType}`,
    /** The relation the junction row carries the target in, also the prefix of its filter and sort keys. */
    targetRelation: string,
    /** Narrows the targets the Assign dialog offers (a permission takes root policies only). */
    targetFilters?: Record<string, string | null>,
    /**
     * The target service's own list read set. Without one of them the server
     * strips every dotted `<targetRelation>.*` filter, so the view offers no search.
     */
    targetReadPermissions: PermissionName[],
    rowAction?: JunctionRowAction,
    createPermission: PermissionName,
    deletePermission: PermissionName,
};
