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

const schemaMapping = {
    realm: EntityType.REALM,
    path: EntityType.PATH,
};

const fields = [
    'id',
    'builtIn',
    'name',
    'displayName',
    'target',
    'description',
    'clientId',
    'realmId',
    'pathId',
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
        ['pathId'],
        ['createdAt'],
        ['updatedAt'],
        ['attributes.*'],
    ],
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        builtIn: 'boolean',
        clientId: { type: 'string', format: 'uuid' },
        description: 'string',
        displayName: 'string',
        id: { type: 'string', format: 'uuid' },
        name: 'string',
        realmId: { type: 'string', format: 'uuid' },
        pathId: { type: 'string', format: 'uuid' },
        target: 'string',
    },
    fields: {
        required: ['realmId', 'clientId'],
        default: [...fields],
        allowed: [...fields, 'attributes.*'],
    },
    filters: {
        arrays: [],
        allowed: ['id', 'builtIn', 'name', 'displayName', 'target', 'clientId', 'realmId', 'pathId', 'createdAt', 'updatedAt', 'attributes.*'],
        indexed: true,
        validate: createAttributeFiltersGate(['attributes.*']),
    },
    relations: {
        allowed: ['realm', 'path'],
        validate: createRelationsReadGate(schemaMapping),
    },
    sorts: { allowed: ['id', 'name', 'updatedAt', 'createdAt'], indexed: false },
    groups: { allowed: ['builtIn'], functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
