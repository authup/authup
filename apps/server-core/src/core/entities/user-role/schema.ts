/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { UserRole } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';

const schemaMapping = { user: EntityType.USER, role: EntityType.ROLE };

export const userRoleSchema = defineSchema<UserRole>({
    name: EntityType.USER_ROLE,
    indexes: [
        ['id'],
        ['roleId', 'userId'],
        ['userId'],
        ['roleRealmId'],
        ['userRealmId'],
        ['createdAt'],
        ['updatedAt'],
    ],
    // `default` pins an explicit root projection: an include= decodes the
    // relation's fields, and the adapter's select-replace would otherwise
    // drop every root column (incl. the id the DISTINCT wrapper needs).
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        id: { type: 'string', format: 'uuid' },
        roleId: { type: 'string', format: 'uuid' },
        roleRealmId: { type: 'string', format: 'uuid' },
        userId: { type: 'string', format: 'uuid' },
        userRealmId: { type: 'string', format: 'uuid' },
    },
    fields: {
        required: ['userRealmId'],
        default: [
            'id',
            'roleId',
            'roleRealmId',
            'userId',
            'userRealmId',
            'createdAt',
            'updatedAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: ['roleId', 'userId', 'id', 'roleRealmId', 'userRealmId', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['user', 'role'], validate: createRelationsReadGate(schemaMapping) },
    sorts: { allowed: ['id', 'createdAt', 'updatedAt'], indexed: true },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
