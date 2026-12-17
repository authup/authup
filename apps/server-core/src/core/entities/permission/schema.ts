/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { Permission } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createTimestampFiltersGate } from '../../query/filters.ts';

export const permissionSchema = defineSchema<Permission>({
    name: EntityType.PERMISSION,
    indexes: [
        ['id'],
        ['name', 'clientId', 'realmId'],
        ['displayName'],
        ['builtIn'],
        ['realmId'],
        ['clientId'],
        ['createdAt'],
        ['updatedAt'],
    ],
    // explicit root projection so an include=permission decodes columns
    // (a schema without fields selects all as a query root but nothing as
    // an include child — see client-permission/user-role schema comments)
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        builtIn: 'boolean',
        clientId: { type: 'string', format: 'uuid' },
        decisionStrategy: 'string',
        description: 'string',
        displayName: 'string',
        id: { type: 'string', format: 'uuid' },
        name: 'string',
        realmId: { type: 'string', format: 'uuid' },
    },
    fields: {
        required: ['realmId', 'clientId'],
        allowed: [
            'id',
            'builtIn',
            'name',
            'displayName',
            'description',
            'decisionStrategy',
            'clientId',
            'realmId',
            'createdAt',
            'updatedAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: ['id', 'displayName', 'name', 'builtIn', 'realmId', 'clientId', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: [] },
    sorts: { allowed: ['id', 'name', 'createdAt', 'updatedAt'], indexed: false },
    groups: { functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
});
