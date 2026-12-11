/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { UserAuthenticator } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';
import { UUID_FIELD_TYPE } from '../../query/field-types.ts';

const schemaMapping = { user: EntityType.USER, realm: EntityType.REALM };

export const userAuthenticatorSchema = defineSchema<UserAuthenticator>({
    name: EntityType.USER_AUTHENTICATOR,
    indexes: [
        ['id'],
        ['kind'],
        ['confirmed'],
        ['userId'],
        ['realmId'],
        ['createdAt'],
        ['updatedAt'],
        ['lastUsedAt'],
    ],
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        confirmed: 'boolean',
        id: UUID_FIELD_TYPE,
        kind: 'string',
        lastUsedAt: 'string',
        name: 'string',
        realmId: UUID_FIELD_TYPE,
        userId: UUID_FIELD_TYPE,
    },
    fields: {
        required: ['realmId', 'userId'],
        allowed: [
            'id',
            'kind',
            'name',
            'confirmed',
            'lastUsedAt',
            'createdAt',
            'updatedAt',
            'userId',
            'realmId',
        ],
    },
    filters: {
        arrays: [],
        allowed: ['id', 'kind', 'confirmed', 'userId', 'realmId', 'lastUsedAt', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['user', 'realm'], validate: createRelationsReadGate(schemaMapping) },
    sorts: { allowed: ['createdAt', 'updatedAt', 'lastUsedAt'], indexed: true },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
