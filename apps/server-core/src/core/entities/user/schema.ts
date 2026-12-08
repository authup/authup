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

export const userSchema = defineSchema<User>({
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
        ['locale'],
        ['colorMode'],
        ['attributes.*'],
    ],
    fields: {
        required: ['id', 'realmId'],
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
            'locale',
            'colorMode',
        ],
        allowed: ['email', 'attributes.*'],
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
            'locale',
            'colorMode',
            'attributes.*',
        ],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: {
        allowed: ['realm', 'path'],
        validate: createRelationsReadGate(schemaMapping),
    },
    sorts: { allowed: ['id', 'name', 'displayName', 'createdAt', 'updatedAt'], indexed: false },
    groups: { functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
