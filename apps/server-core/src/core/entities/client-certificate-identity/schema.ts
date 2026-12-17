/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { ClientCertificateIdentity } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';

const schemaMapping = {
    client: EntityType.CLIENT,
    realm: EntityType.REALM,
    trustAnchor: EntityType.TRUST_ANCHOR,
};

export const clientCertificateIdentitySchema = defineSchema<ClientCertificateIdentity>({
    name: EntityType.CLIENT_CERTIFICATE_IDENTITY,
    indexes: [
        ['id'],
        ['value', 'type', 'trustAnchorId'],
        ['trustAnchorId'],
        ['clientId'],
        ['realmId'],
        ['createdAt'],
        ['updatedAt'],
    ],
    // see user-role schema: explicit root projection for include= decodes
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        clientId: { type: 'string', format: 'uuid' },
        id: { type: 'string', format: 'uuid' },
        realmId: { type: 'string', format: 'uuid' },
        trustAnchorId: { type: 'string', format: 'uuid' },
        type: 'string',
        value: 'string',
    },
    fields: {
        required: ['realmId', 'clientId'],
        default: [
            'id',
            'type',
            'value',
            'trustAnchorId',
            'clientId',
            'realmId',
            'createdAt',
            'updatedAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: [
            'id',
            'value',
            'trustAnchorId',
            'clientId',
            'realmId',
            'createdAt',
            'updatedAt',
        ],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: {
        allowed: ['client', 'realm', 'trustAnchor'],
        validate: createRelationsReadGate(schemaMapping),
    },
    sorts: {
        allowed: [
            'id',
            'value',
            'trustAnchorId',
            'clientId',
            'realmId',
            'createdAt',
            'updatedAt',
        ],
        indexed: true,
    },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
