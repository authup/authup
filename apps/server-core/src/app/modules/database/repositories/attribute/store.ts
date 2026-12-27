/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TypeormKeyResolver } from '@rapiq/adapter-typeorm';
import type { KeyResolverMap } from '@rapiq/core';
import type { AttributeStore } from '@repoly/typeorm';
import { defineAttributeKeyResolvers } from '@repoly/typeorm';
import {
    EntityType,
    IDENTITY_PROVIDER_PROPERTY_NAMES_ALL,
    RealmAttributeName,
    UserAttributeName,
} from '@authup/core-kit';
import { POLICY_OPTION_NAMES } from '../../../../../core/entities/policy/constants.ts';
import { IDENTITY_PROVIDER_SECRET_ATTRIBUTES } from '../../../../../core/identity/provider/constants.ts';
import {
    IdentityProviderAttributeEntity,
    PolicyAttributeEntity,
    RealmAttributeEntity,
    RoleAttributeEntity,
    UserAttributeEntity,
} from '../../../../../adapters/database/domains/index.ts';

export const USER_ATTRIBUTE_STORE : AttributeStore = {
    target: UserAttributeEntity,
    foreignKey: 'userId',
    scopeProperties: ['realmId'],
    properties: Object.values(UserAttributeName),
    custom: true,
};

export const REALM_ATTRIBUTE_STORE : AttributeStore = {
    target: RealmAttributeEntity,
    foreignKey: 'realmId',
    properties: Object.values(RealmAttributeName),
};

export const ROLE_ATTRIBUTE_STORE : AttributeStore = {
    target: RoleAttributeEntity,
    foreignKey: 'roleId',
    scopeProperties: ['realmId'],
    custom: true,
};

export const POLICY_ATTRIBUTE_STORE : AttributeStore = {
    target: PolicyAttributeEntity,
    foreignKey: 'policyId',
    scopeProperties: ['realmId'],
    properties: 'all',
};

export const IDENTITY_PROVIDER_ATTRIBUTE_STORE : AttributeStore = {
    target: IdentityProviderAttributeEntity,
    foreignKey: 'providerId',
    scopeProperties: ['realmId'],
    properties: IDENTITY_PROVIDER_PROPERTY_NAMES_ALL,
    unhashed: IDENTITY_PROVIDER_SECRET_ATTRIBUTES,
};

/**
 * The key resolvers of every schema an attribute store serves, handed to
 * every query: a resolver serves its schema's records at the root and
 * through each relation reaching them (`include=user`).
 */
export const ATTRIBUTE_KEY_RESOLVERS : KeyResolverMap<TypeormKeyResolver> = defineAttributeKeyResolvers({
    [EntityType.USER]: USER_ATTRIBUTE_STORE,
    [EntityType.ROLE]: ROLE_ATTRIBUTE_STORE,
    [EntityType.REALM]: REALM_ATTRIBUTE_STORE,
    [EntityType.IDENTITY_PROVIDER]: IDENTITY_PROVIDER_ATTRIBUTE_STORE,
    [EntityType.POLICY]: { store: POLICY_ATTRIBUTE_STORE, keys: [...POLICY_OPTION_NAMES] },
});
