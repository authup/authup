/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IFilter } from '@rapiq/core';
import { defineSchema } from '@rapiq/core';
import type {
    IdentityProvider,
    LdapIdentityProvider,
    OAuth2IdentityProviderBase,
} from '@authup/core-kit';
import { EntityType, IDENTITY_PROVIDER_PROPERTY_NAMES_ALL } from '@authup/core-kit';
import { createFieldsReadGate } from '../../query/fields.ts';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createTimestampFiltersGate } from '../../query/filters.ts';
import type { QueryDecodeContext } from '../../query/types.ts';
import { IDENTITY_PROVIDER_SECRET_ATTRIBUTES } from '../../identity/provider/constants.ts';
import { buildConfigReadGates, createConfigFiltersGate } from './gate.ts';
import { UUID_FIELD_TYPE } from '../../query/field-types.ts';

const schemaMapping = { realm: EntityType.REALM };

type IdentityProviderRecord = IdentityProvider &
    Partial<OAuth2IdentityProviderBase> &
    Partial<Omit<LdapIdentityProvider, keyof IdentityProvider>>;

const secrets : readonly string[] = IDENTITY_PROVIDER_SECRET_ATTRIBUTES;

/**
 * The settings lead no index: their values are text, which no
 * `(kind, name, value)` index of the attribute table can hold. A filter
 * on one is anchored by another key (`protocol`, `realmId`, `name`).
 * The secrets are never filterable, nor is the JSON `tls`, which no
 * operand matches.
 */
const FILTER_SETTINGS = IDENTITY_PROVIDER_PROPERTY_NAMES_ALL.filter((name) => !secrets.includes(name) && name !== 'tls');

const timestampFiltersGate = createTimestampFiltersGate();
const configFiltersGate = createConfigFiltersGate();

export const identityProviderSchema = defineSchema<IdentityProviderRecord>({
    name: EntityType.IDENTITY_PROVIDER,
    indexes: [
        ['id'],
        ['name', 'realmId'],
        ['displayName'],
        ['protocol'],
        ['enabled'],
        ['realmId'],
        ['createdAt'],
        ['updatedAt'],
    ],
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        displayName: 'string',
        enabled: 'boolean',
        id: UUID_FIELD_TYPE,
        name: 'string',
        preset: 'string',
        protocol: 'string',
        realmId: UUID_FIELD_TYPE,
    },
    fields: {
        required: ['realmId'],
        default: [
            'id',
            'name',
            'displayName',
            'protocol',
            'preset',
            'enabled',
            'realmId',
            'createdAt',
            'updatedAt',
        ],
        allowed: IDENTITY_PROVIDER_PROPERTY_NAMES_ALL,
        validateMany: createFieldsReadGate(buildConfigReadGates()),
    },
    filters: {
        arrays: [],
        allowed: ['name', 'displayName', 'protocol', 'enabled', 'realmId', 'id', 'createdAt', 'updatedAt', ...FILTER_SETTINGS],
        indexed: true,
        validate: async (input: IFilter, context: QueryDecodeContext | undefined) => {
            const output = await timestampFiltersGate(input, context);

            return output ? configFiltersGate(input, context) : output;
        },
    },
    relations: { allowed: ['realm'], validate: createRelationsReadGate(schemaMapping) },
    sorts: { allowed: ['id', 'name', 'createdAt', 'updatedAt'], indexed: false },
    groups: { functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
