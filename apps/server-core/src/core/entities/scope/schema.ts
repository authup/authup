/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { Scope } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';
import { UUID_FIELD_TYPE } from '../../query/field-types.ts';

const schemaMapping = { realm: EntityType.REALM };

export const scopeSchema = defineSchema<Scope>({
    name: EntityType.SCOPE,
    indexes: [
        ['id'],
        ['name', 'realmId'],
        ['displayName'],
        ['builtIn'],
        ['realmId'],
        ['createdAt'],
        ['updatedAt'],
    ],
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        builtIn: 'boolean',
        description: 'string',
        displayName: 'string',
        id: UUID_FIELD_TYPE,
        name: 'string',
        realmId: UUID_FIELD_TYPE,
    },
    fields: {
        required: ['realmId'],
        allowed: [
            'id',
            'builtIn',
            'name',
            'displayName',
            'description',
            'realmId',
            'createdAt',
            'updatedAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: ['id', 'builtIn', 'name', 'displayName', 'realmId', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['realm'], validate: createRelationsReadGate(schemaMapping) },
    sorts: { allowed: ['id', 'name', 'updatedAt', 'createdAt'], indexed: false },
    groups: { functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
