/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { Realm } from '@authup/core-kit';
import { EntityType, RealmAttributeName } from '@authup/core-kit';
import { createAttributeFiltersGate } from '../../query/filters.ts';
import { UUID_FIELD_TYPE } from '../../query/field-types.ts';

export const realmSchema = defineSchema<Realm>({
    name: EntityType.REALM,
    indexes: [
        ['id'],
        ['name'],
        ['builtIn'],
        ['displayName'],
        ['createdAt'],
        ['updatedAt'],
        ...Object.values(RealmAttributeName).map((name) => [name]),
    ],
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        builtIn: 'boolean',
        description: 'string',
        displayName: 'string',
        id: UUID_FIELD_TYPE,
        name: 'string',
    },
    fields: {
        default: [
            'id',
            'name',
            'displayName',
            'description',
            'builtIn',
            'createdAt',
            'updatedAt',
        ],
        allowed: Object.values(RealmAttributeName),
    },
    filters: {
        arrays: [],
        allowed: ['id', 'builtIn', 'displayName', 'name', 'createdAt', 'updatedAt', ...Object.values(RealmAttributeName)],
        indexed: true,
        validate: createAttributeFiltersGate(Object.values(RealmAttributeName)),
    },
    relations: { allowed: [] },
    sorts: { allowed: ['id', 'name', 'createdAt', 'updatedAt'], indexed: false },
    groups: { functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
});
