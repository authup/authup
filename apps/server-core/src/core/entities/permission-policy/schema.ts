/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { PermissionPolicy } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';

const schemaMapping = { permission: EntityType.PERMISSION, policy: EntityType.POLICY };

export const permissionPolicySchema = defineSchema<PermissionPolicy>({
    name: EntityType.PERMISSION_POLICY,
    indexes: [
        ['id'],
        ['permissionId', 'policyId'],
        ['policyId'],
        ['permissionRealmId'],
        ['policyRealmId'],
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
        policyRealmId: { type: 'string', format: 'uuid' },
    },
    fields: {
        required: ['permissionRealmId'],
        default: [
            'id',
            'permissionId',
            'permissionRealmId',
            'policyId',
            'policyRealmId',
            'createdAt',
            'updatedAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: ['permissionId', 'policyId', 'id', 'permissionRealmId', 'policyRealmId', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['permission', 'policy'], validate: createRelationsReadGate(schemaMapping) },
    sorts: { allowed: ['id', 'createdAt', 'updatedAt'], indexed: true },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
