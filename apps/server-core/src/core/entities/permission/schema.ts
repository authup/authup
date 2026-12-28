/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { Permission } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';

const schemaMapping = { path: EntityType.PATH };

export const permissionSchema = defineSchema<Permission>({
    name: EntityType.PERMISSION,
    indexes: [
        ['id'],
        ['name', 'clientId', 'realmId'],
        ['displayName'],
        ['builtIn'],
        ['realmId'],
        ['pathId'],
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
        pathId: { type: 'string', format: 'uuid' },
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
            'pathId',
            'createdAt',
            'updatedAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: ['id', 'displayName', 'name', 'builtIn', 'realmId', 'pathId', 'clientId', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: {
        allowed: ['path'],
        validate: createRelationsReadGate(schemaMapping),
    },
    sorts: { allowed: ['id', 'name', 'createdAt', 'updatedAt'], indexed: false },
    groups: { allowed: ['builtIn'], functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
