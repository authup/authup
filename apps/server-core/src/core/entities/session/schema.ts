/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { Session } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { SESSION_FILTER_KEYS } from '../../authentication/session/types.ts';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';
import { UUID_FIELD_TYPE } from '../../query/field-types.ts';

const schemaMapping = {
    realm: EntityType.REALM,
    user: EntityType.USER,
    client: EntityType.CLIENT,
};

export const sessionSchema = defineSchema<Session>({
    name: EntityType.SESSION,
    indexes: [
        ['id'],
        ['sub'],
        ['subKind'],
        ['userId'],
        ['clientId'],
        ['realmId'],
        ['seenAt'],
        ['expiresAt'],
        ['userId', 'seenAt'],
        ['realmId', 'seenAt'],
        ['createdAt'],
        ['updatedAt'],
    ],
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        authMethod: 'string',
        clientId: UUID_FIELD_TYPE,
        expiresAt: 'string',
        id: UUID_FIELD_TYPE,
        ipAddress: 'string',
        mfaAt: 'string',
        realmId: UUID_FIELD_TYPE,
        refreshedAt: 'string',
        seenAt: 'string',
        sub: 'string',
        subKind: 'string',
        userAgent: 'string',
        userId: UUID_FIELD_TYPE,
    },
    fields: {
        required: ['realmId', 'sub', 'subKind'],
        allowed: [
            'id',
            'sub',
            'subKind',
            'ipAddress',
            'userAgent',
            'authMethod',
            'mfaAt',
            'expiresAt',
            'refreshedAt',
            'seenAt',
            'createdAt',
            'updatedAt',
            'userId',
            'clientId',
            'realmId',
        ],
    },
    filters: {
        arrays: [],
        allowed: [...SESSION_FILTER_KEYS, 'expiresAt', 'seenAt', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['realm', 'user', 'client'], validate: createRelationsReadGate(schemaMapping) },
    sorts: { allowed: ['seenAt', 'expiresAt', 'createdAt', 'updatedAt'], indexed: true },
    groups: { functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
