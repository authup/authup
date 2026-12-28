/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { User } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { OAuth2UIColorMode } from '@authup/specs';
import { createRelationsReadGate } from '../../query/relations.ts';
import { createAttributeFiltersGate } from '../../query/filters.ts';

const schemaMapping = {
    realm: EntityType.REALM,
    path: EntityType.PATH,
};

export const userSchema = defineSchema<User>({
    name: EntityType.USER,
    indexes: [
        ['id'],
        ['name', 'realmId'],
        ['displayName'],
        ['email'],
        ['realmId'],
        ['pathId'],
        ['active'],
        ['createdAt'],
        ['updatedAt'],
        ['locale'],
        ['colorMode'],
        ['attributes.*'],
    ],
    types: {
        createdAt: 'date',
        updatedAt: 'date',
        active: 'boolean',
        avatar: 'string',
        colorMode: { type: 'string', enum: Object.values(OAuth2UIColorMode) as [OAuth2UIColorMode, ...OAuth2UIColorMode[]] },
        cover: 'string',
        displayName: 'string',
        email: 'string',
        emailVerified: 'boolean',
        firstName: 'string',
        id: { type: 'string', format: 'uuid' },
        lastName: 'string',
        locale: 'string',
        name: 'string',
        nameLocked: 'boolean',
        pathId: { type: 'string', format: 'uuid' },
        realmId: { type: 'string', format: 'uuid' },
        status: 'string',
        statusMessage: 'string',
    },
    fields: {
        required: ['id', 'realmId'],
        default: [
            'id',
            'name',
            'nameLocked',
            'firstName',
            'lastName',
            'displayName',
            'emailVerified',
            'avatar',
            'cover',
            'active',
            'status',
            'statusMessage',
            'createdAt',
            'updatedAt',
            'realmId',
            'pathId',
            'locale',
            'colorMode',
        ],
        allowed: ['email', 'attributes.*'],
    },
    filters: {
        arrays: [],
        allowed: [
            'id',
            'name',
            'displayName',
            'email',
            'realmId',
            'pathId',
            'active',
            'createdAt',
            'updatedAt',
            'locale',
            'colorMode',
            'attributes.*',
        ],
        indexed: true,
        validate: createAttributeFiltersGate(['attributes.*']),
    },
    relations: {
        allowed: ['realm', 'path'],
        validate: createRelationsReadGate(schemaMapping),
    },
    sorts: { allowed: ['id', 'name', 'displayName', 'createdAt', 'updatedAt'], indexed: false },
    groups: { allowed: ['active'], functions: { bucket: { allowed: ['createdAt'] } } },
    aggregates: { functions: { count: {} } },
    pagination: { maxLimit: 50 },
    schemaMapping,
});
