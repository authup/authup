/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { RoleAttribute } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';
import { UUID_FIELD_TYPE } from '../../query/field-types.ts';

const schemaMapping = { role: EntityType.ROLE, realm: EntityType.REALM };

export const roleAttributeSchema = defineSchema<RoleAttribute>({
    name: EntityType.ROLE_ATTRIBUTE,
    indexes: [
        ['id'],
        ['name', 'roleId'],
        ['roleId'],
        ['realmId'],
        ['createdAt'],
        ['updatedAt'],
    ],
    // see user-role schema — explicit root projection for include= decodes
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        id: UUID_FIELD_TYPE,
        kind: 'string',
        name: 'string',
        realmId: UUID_FIELD_TYPE,
        roleId: UUID_FIELD_TYPE,
        value: 'string',
        valueType: 'string',
    },
    fields: {
        required: ['realmId', 'valueType'],
        default: [
            'id',
            'name',
            'kind',
            'valueType',
            'value',
            'roleId',
            'realmId',
            'createdAt',
            'updatedAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: ['id', 'name', 'roleId', 'realmId', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['role', 'realm'], validate: createRelationsReadGate(schemaMapping) },
    sorts: {
        allowed: [
            'id',
            'name',
            'roleId',
            'realmId',
            'createdAt',
            'updatedAt',
        ],
        indexed: true,
    },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
