/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { User } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';

const schemaMapping = {
    realm: EntityType.REALM,
    path: EntityType.PATH,
};

// Upstream: tada5hi/rapiq#1039 (a map-typed key-value relation is no relation key of a typed schema)
type UserSchemaRecord = Omit<User, 'attributes'> & { attributes?: { name: string, value: unknown }[] };

export const userSchema = defineSchema<UserSchemaRecord>({
    name: EntityType.USER,
    indexes: [
        ['id'],
        ['name', 'realmId'],
        ['displayName'],
        ['realmId'],
        ['pathId'],
        ['active'],
        ['createdAt'],
        ['updatedAt'],
    ],
    fields: {
        default: [
            'id',
            'name',
            'nameLocked',
            'firstName',
            'lastName',
            'displayName',
            'emailVerified',
            'avatar',
            'cover',
            'active',
            'status',
            'statusMessage',
            'createdAt',
            'updatedAt',
            'realmId',
            'pathId',
        ],
        allowed: ['email'],
    },
    filters: {
        arrays: [],
        allowed: [
            'id',
            'name',
            'displayName',
            'realmId',
            'pathId',
            'active',
            'createdAt',
            'updatedAt',
        ],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: {
        allowed: ['realm', 'path', 'attributes'],
        keyValue: ['attributes'],
        validate: createRelationsReadGate(schemaMapping),
    },
    sorts: { allowed: ['id', 'name', 'displayName', 'createdAt', 'updatedAt'], indexed: false },
    groups: { functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
