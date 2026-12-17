/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { Consent } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { CONSENT_FILTER_KEYS } from './types.ts';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';

const schemaMapping = { realm: EntityType.REALM };

export const consentSchema = defineSchema<Consent>({
    name: EntityType.CONSENT,
    indexes: [
        ['id'],
        ['clientId', 'sub', 'subKind', 'scope'],
        ['sub'],
        ['subKind'],
        ['scope'],
        ['realmId'],
        ['userId'],
        ['createdAt'],
        ['updatedAt'],
    ],
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        clientId: { type: 'string', format: 'uuid' },
        expiresAt: 'string',
        id: { type: 'string', format: 'uuid' },
        realmId: { type: 'string', format: 'uuid' },
        scope: 'string',
        sub: 'string',
        subKind: 'string',
        userId: { type: 'string', format: 'uuid' },
    },
    fields: {
        required: ['realmId', 'sub', 'subKind'],
        default: [
            'id',
            'clientId',
            'realmId',
            'userId',
            'sub',
            'subKind',
            'scope',
            'expiresAt',
            'createdAt',
            'updatedAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: [...CONSENT_FILTER_KEYS, 'userId', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['realm'], validate: createRelationsReadGate(schemaMapping) },
    sorts: { allowed: ['createdAt', 'updatedAt', 'scope'], indexed: true },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
