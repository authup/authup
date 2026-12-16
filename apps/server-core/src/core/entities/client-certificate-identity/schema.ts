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
import { UUID_FIELD_TYPE } from '../../query/field-types.ts';

const schemaMapping = {
    client: EntityType.CLIENT,
    realm: EntityType.REALM,
    trustAnchor: EntityType.TRUST_ANCHOR,
};

export const clientCertificateIdentitySchema = defineSchema<ClientCertificateIdentity>({
    name: EntityType.CLIENT_CERTIFICATE_IDENTITY,
    indexes: [
        ['id'],
        ['subject', 'trustAnchorId'],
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
        clientId: UUID_FIELD_TYPE,
        id: UUID_FIELD_TYPE,
        realmId: UUID_FIELD_TYPE,
        subject: 'string',
        trustAnchorId: UUID_FIELD_TYPE,
    },
    fields: {
        required: ['realmId', 'clientId'],
        default: [
            'id',
            'subject',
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
            'subject',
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
            'subject',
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
