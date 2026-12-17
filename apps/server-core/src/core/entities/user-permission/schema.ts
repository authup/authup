/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { UserPermission } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';

const schemaMapping = { user: EntityType.USER, permission: EntityType.PERMISSION };

export const userPermissionSchema = defineSchema<UserPermission>({
    name: EntityType.USER_PERMISSION,
    indexes: [
        ['id'],
        ['permissionId', 'userId'],
        ['userId'],
        ['userRealmId'],
        ['permissionRealmId'],
        ['policyId'],
        ['createdAt'],
        ['updatedAt'],
    ],
    // see user-role schema — explicit root projection for include= decodes
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        id: { type: 'string', format: 'uuid' },
        permissionId: { type: 'string', format: 'uuid' },
        permissionRealmId: { type: 'string', format: 'uuid' },
        policyId: { type: 'string', format: 'uuid' },
        realmScope: 'string',
        userId: { type: 'string', format: 'uuid' },
        userRealmId: { type: 'string', format: 'uuid' },
    },
    fields: {
        required: ['userRealmId'],
        default: [
            'id',
            'policyId',
            'realmScope',
            'permissionId',
            'permissionRealmId',
            'userId',
            'userRealmId',
            'createdAt',
            'updatedAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: ['userId', 'permissionId', 'id', 'userRealmId', 'permissionRealmId', 'policyId', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['user', 'permission'], validate: createRelationsReadGate(schemaMapping) },
    sorts: { allowed: ['id', 'createdAt', 'updatedAt'], indexed: true },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
