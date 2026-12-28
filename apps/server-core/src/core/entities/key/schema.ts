/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { Key } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';

const schemaMapping = { realm: EntityType.REALM };

export const keySchema = defineSchema<Key>({
    name: EntityType.KEY,
    indexes: [
        ['id'],
        ['name', 'realmId'],
        ['type'],
        ['use'],
        ['status'],
        ['realmId'],
        ['priority', 'realmId', 'type'],
        ['createdAt'],
        ['updatedAt'],
    ],
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        certificate: 'string',
        encryptionKey: 'string',
        id: { type: 'string', format: 'uuid' },
        name: 'string',
        priority: 'integer',
        realmId: { type: 'string', format: 'uuid' },
        signatureAlgorithm: 'string',
        status: 'string',
        type: 'string',
        use: 'string',
    },
    fields: {
        required: ['realmId'],
        default: [
            'id',
            'name',
            'type',
            'use',
            'priority',
            'status',
            'signatureAlgorithm',
            'realmId',
            'createdAt',
            'updatedAt',
        ],
        allowed: ['encryptionKey', 'certificate'],
    },
    filters: {
        arrays: [],
        allowed: [
            'id',
            'name',
            'type',
            'use',
            'status',
            'realmId',
            'priority',
            'createdAt',
            'updatedAt',
        ],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['realm'], validate: createRelationsReadGate(schemaMapping) },
    sorts: {
        allowed: [
            'id',
            'name',
            'priority',
            'use',
            'status',
            'createdAt',
            'updatedAt',
        ],
        indexed: false,
    },
    groups: { allowed: ['type', 'use', 'status'], functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
