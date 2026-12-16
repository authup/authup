/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { Role } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createAttributeFiltersGate } from '../../query/filters.ts';
import { UUID_FIELD_TYPE } from '../../query/field-types.ts';

const schemaMapping = { realm: EntityType.REALM };

const fields = [
    'id',
    'builtIn',
    'name',
    'displayName',
    'target',
    'description',
    'clientId',
    'realmId',
    'createdAt',
    'updatedAt',
] as const;

export const roleSchema = defineSchema<Role>({
    name: EntityType.ROLE,
    indexes: [
        ['id'],
        ['name', 'clientId', 'realmId'],
        ['displayName'],
        ['builtIn'],
        ['target'],
        ['clientId'],
        ['realmId'],
        ['createdAt'],
        ['updatedAt'],
        ['attributes.*'],
    ],
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        builtIn: 'boolean',
        clientId: UUID_FIELD_TYPE,
        description: 'string',
        displayName: 'string',
        id: UUID_FIELD_TYPE,
        name: 'string',
        realmId: UUID_FIELD_TYPE,
        target: 'string',
    },
    fields: {
        required: ['realmId', 'clientId'],
        default: [...fields],
        allowed: [...fields, 'attributes.*'],
    },
    filters: {
        arrays: [],
        allowed: ['id', 'builtIn', 'name', 'displayName', 'target', 'clientId', 'realmId', 'createdAt', 'updatedAt', 'attributes.*'],
        indexed: true,
        validate: createAttributeFiltersGate(['attributes.*']),
    },
    relations: {
        allowed: ['realm'],
        validate: createRelationsReadGate(schemaMapping),
    },
    sorts: { allowed: ['id', 'name', 'updatedAt', 'createdAt'], indexed: false },
    groups: { functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
