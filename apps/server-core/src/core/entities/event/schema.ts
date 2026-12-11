/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { Event } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createTimestampFiltersGate } from '../../query/filters.ts';
import { createRelationsReadGate } from '../../query/relations.ts';
import { UUID_FIELD_TYPE } from '../../query/field-types.ts';

const schemaMapping = { references: EntityType.EVENT_REFERENCE };

export const eventSchema = defineSchema<Event>({
    name: EntityType.EVENT,
    indexes: [
        ['id'],
        ['name', 'scope'],
        ['scope'],
        ['refType', 'refId'],
        ['refId'],
        ['clientId'],
        ['sessionId'],
        ['actorType'],
        ['actorId'],
        ['actorName', 'requestIpAddress', 'createdAt'],
        ['requestIpAddress'],
        ['realmId'],
        ['expiring'],
        ['realmId', 'createdAt'],
        ['createdAt'],
    ],
    types: {
        createdAt: 'date',
        actorId: UUID_FIELD_TYPE,
        actorName: 'string',
        actorType: 'string',
        clientId: UUID_FIELD_TYPE,
        data: 'string',
        expiresAt: 'string',
        expiring: 'boolean',
        id: UUID_FIELD_TYPE,
        name: 'string',
        realmId: UUID_FIELD_TYPE,
        refId: 'string',
        refType: 'string',
        requestIpAddress: 'string',
        requestMethod: 'string',
        requestPath: 'string',
        requestUserAgent: 'string',
        scope: 'string',
        sessionId: UUID_FIELD_TYPE,
    },
    fields: {
        required: ['id', 'realmId', 'actorId', 'actorType'],
        allowed: [
            'id',
            'scope',
            'name',
            'refType',
            'refId',
            'clientId',
            'sessionId',
            'actorType',
            'actorId',
            'actorName',
            'requestPath',
            'requestMethod',
            'requestIpAddress',
            'requestUserAgent',
            'realmId',
            'data',
            'expiring',
            'expiresAt',
            'createdAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: [
            'id',
            'scope',
            'name',
            'refType',
            'refId',
            'clientId',
            'sessionId',
            'actorType',
            'actorId',
            'actorName',
            'requestIpAddress',
            'realmId',
            'expiring',
            'createdAt',
        ],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['references'], validate: createRelationsReadGate(schemaMapping) },
    sorts: { allowed: ['createdAt', 'id'], indexed: true },
    groups: {
        allowed: ['scope', 'name', 'refType'],
        functions: { bucket: { allowed: ['createdAt'] } },
    },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
