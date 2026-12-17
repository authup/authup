/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { ClientRole } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';

const schemaMapping = { client: EntityType.CLIENT, role: EntityType.ROLE };

export const clientRoleSchema = defineSchema<ClientRole>({
    name: EntityType.CLIENT_ROLE,
    indexes: [
        ['id'],
        ['roleId', 'clientId'],
        ['clientId'],
        ['clientRealmId'],
        ['roleRealmId'],
        ['createdAt'],
        ['updatedAt'],
    ],
    // see user-role schema — explicit root projection for include= decodes
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        clientId: { type: 'string', format: 'uuid' },
        clientRealmId: { type: 'string', format: 'uuid' },
        id: { type: 'string', format: 'uuid' },
        roleId: { type: 'string', format: 'uuid' },
        roleRealmId: { type: 'string', format: 'uuid' },
    },
    fields: {
        required: ['clientRealmId'],
        default: [
            'id',
            'clientId',
            'clientRealmId',
            'roleId',
            'roleRealmId',
            'createdAt',
            'updatedAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: ['clientId', 'roleId', 'id', 'clientRealmId', 'roleRealmId', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['client', 'role'], validate: createRelationsReadGate(schemaMapping) },
    sorts: { allowed: ['id', 'createdAt', 'updatedAt'], indexed: true },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
