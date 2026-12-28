/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import { POLICY_OPTION_NAMES } from './constants.ts';
import type { PolicyOptionName } from './constants.ts';
import type { Policy } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createAttributeFiltersGate } from '../../query/filters.ts';

const schemaMapping = {
    children: EntityType.POLICY,
    realm: EntityType.REALM,
    client: EntityType.CLIENT,
    path: EntityType.PATH,
};

type PolicyRecord = Policy & Partial<Record<PolicyOptionName, string>>;

/**
 * The options lead no index: their values are text, which no
 * `(kind, name, value)` index of the attribute table can hold. A filter
 * on one is anchored by another key (`type`, `realmId`, `parentId`).
 * The JSON options, which no operand matches, are not filterable.
 */
const FILTER_OPTIONS = POLICY_OPTION_NAMES.filter((name) => name !== 'query' && name !== 'names' && name !== 'types');

export const policySchema = defineSchema<PolicyRecord>({
    name: EntityType.POLICY,
    indexes: [
        ['id'],
        ['name', 'clientId', 'realmId'],
        ['displayName'],
        ['type'],
        ['parentId'],
        ['realmId'],
        ['pathId'],
        ['clientId'],
        ['builtIn'],
        ['createdAt'],
        ['updatedAt'],
    ],
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        builtIn: 'boolean',
        clientId: { type: 'string', format: 'uuid' },
        description: 'string',
        displayName: 'string',
        id: { type: 'string', format: 'uuid' },
        invert: 'boolean',
        name: 'string',
        parentId: { type: 'string', format: 'uuid' },
        realmId: { type: 'string', format: 'uuid' },
        pathId: { type: 'string', format: 'uuid' },
        type: 'string',
    },
    fields: {
        required: ['realmId', 'clientId'],
        default: [
            'id',
            'builtIn',
            'type',
            'displayName',
            'name',
            'description',
            'invert',
            'parentId',
            'clientId',
            'realmId',
            'pathId',
            'createdAt',
            'updatedAt',
        ],
        allowed: [...POLICY_OPTION_NAMES],
    },
    filters: {
        arrays: [],
        allowed: ['id', 'name', 'displayName', 'type', 'parentId', 'clientId', 'realmId', 'pathId', 'builtIn', 'createdAt', 'updatedAt', ...FILTER_OPTIONS],
        indexed: true,
        validate: createAttributeFiltersGate(FILTER_OPTIONS),
    },
    relations: { allowed: ['children', 'realm', 'client', 'path'], validate: createRelationsReadGate(schemaMapping) },
    sorts: { allowed: ['id', 'name', 'createdAt', 'updatedAt'], indexed: false },
    groups: { allowed: ['builtIn'], functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
