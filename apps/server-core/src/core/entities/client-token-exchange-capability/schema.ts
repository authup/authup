/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { ClientTokenExchangeCapability } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';
import { UUID_FIELD_TYPE } from '../../query/field-types.ts';

const schemaMapping = { client: EntityType.CLIENT, realm: EntityType.REALM };

export const clientTokenExchangeCapabilitySchema = defineSchema<ClientTokenExchangeCapability>({
    name: EntityType.CLIENT_TOKEN_EXCHANGE_CAPABILITY,
    indexes: [
        ['id'],
        ['clientId', 'audience'],
        ['audience'],
        ['realmId'],
        ['createdAt'],
        ['updatedAt'],
    ],
    // see user-role schema: explicit root projection for include= decodes
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        audience: 'string',
        clientId: UUID_FIELD_TYPE,
        id: UUID_FIELD_TYPE,
        maxAge: 'integer',
        realmId: UUID_FIELD_TYPE,
        realmScope: 'string',
        value: 'string',
    },
    fields: {
        required: ['realmId'],
        default: [
            'id',
            'audience',
            'value',
            'maxAge',
            'realmScope',
            'clientId',
            'realmId',
            'createdAt',
            'updatedAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: ['id', 'audience', 'clientId', 'realmId', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['client', 'realm'], validate: createRelationsReadGate(schemaMapping) },
    sorts: {
        allowed: ['id', 'audience', 'clientId', 'realmId', 'createdAt', 'updatedAt'],
        indexed: true,
    },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
