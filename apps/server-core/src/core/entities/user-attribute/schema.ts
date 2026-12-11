/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { UserAttribute } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';
import { UUID_FIELD_TYPE } from '../../query/field-types.ts';

const schemaMapping = { user: EntityType.USER, realm: EntityType.REALM };

export const userAttributeSchema = defineSchema<UserAttribute>({
    name: EntityType.USER_ATTRIBUTE,
    indexes: [
        ['id'],
        ['name', 'userId'],
        ['userId'],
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
        userId: UUID_FIELD_TYPE,
        value: 'string',
        valueType: 'string',
    },
    fields: {
        required: ['realmId', 'userId', 'valueType'],
        default: [
            'id',
            'name',
            'kind',
            'valueType',
            'value',
            'userId',
            'realmId',
            'createdAt',
            'updatedAt',
        ],
    },
    filters: {
        arrays: [],
        allowed: ['id', 'name', 'userId', 'realmId', 'createdAt', 'updatedAt'],
        indexed: true,
        validate: createTimestampFiltersGate(),
    },
    relations: { allowed: ['user', 'realm'], validate: createRelationsReadGate(schemaMapping) },
    sorts: {
        allowed: [
            'id',
            'name',
            'userId',
            'realmId',
            'createdAt',
            'updatedAt',
        ],
        indexed: true,
    },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
