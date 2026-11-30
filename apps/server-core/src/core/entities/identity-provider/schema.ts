/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { IdentityProvider } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';

const schemaMapping = { realm: EntityType.REALM };

export const identityProviderSchema = defineSchema<IdentityProvider>({
    name: EntityType.IDENTITY_PROVIDER,
    indexes: [
        ['id'],
        ['name', 'realmId'],
        ['displayName'],
        ['protocol'],
        ['enabled'],
        ['realmId'],
        ['createdAt'],
        ['updatedAt'],
    ],
    fields: {
        default: [
            'id',
            'name',
            'displayName',
            'protocol',
            'preset',
            'enabled',
            'realmId',
            'createdAt',
            'updatedAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: ['name', 'displayName', 'protocol', 'enabled', 'realmId', 'id', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['realm'], validate: createRelationsReadGate(schemaMapping) },
    sorts: { allowed: ['id', 'name', 'createdAt', 'updatedAt'], indexed: false },
    groups: { functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
