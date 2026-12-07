/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityProvider } from './entity.ts';
import type { LdapIdentityProvider } from './ldap/types.ts';
import type { OAuth2IdentityProviderBase } from './oauth2/types.ts';

export enum IdentityProviderProtocol {
    LDAP = 'ldap',
    OAUTH2 = 'oauth2',
    OIDC = 'oidc',
}

/**
 * Validation issue codes of the protocol attributes. They share the
 * `validup` translation namespace with validup's own vocabulary, so each
 * carries a prefix no vocabulary code takes.
 */
export enum IdentityProviderIssueCode {
    /**
     * data: `{ protocol }`, the protocol the attributes belong to.
     */
    PROTOCOL_MISMATCH = 'identity_provider_protocol_mismatch',
    /**
     * The preset resolves to no oauth2 or oidc protocol.
     */
    PRESET_UNSUPPORTED = 'identity_provider_preset_unsupported',
    /**
     * A preset is set on attributes that take none.
     */
    PRESET_FORBIDDEN = 'identity_provider_preset_forbidden',
}

export enum IdentityProviderMappingSyncMode {
    /**
     * Synchronize on initial user login.
     */
    ONCE = 'once',
    /**
     * Synchronize on every user login.
     */
    ALWAYS = 'always',
    /**
     * Synchronize based on idp configuration.
     */
    INHERIT = 'inherit',
}

/**
 * A protocol setting of an identity provider: no column, stored next to
 * the provider row.
 */
export type IdentityProviderPropertyName = Exclude<
    keyof OAuth2IdentityProviderBase | keyof LdapIdentityProvider,
    keyof IdentityProvider
>;

const IDENTITY_PROVIDER_ENROLLMENT_PROPERTY_NAMES : IdentityProviderPropertyName[] = [
    'enrollmentEnabled',
    'enrollmentPolicyId',
];

const IDENTITY_PROVIDER_OAUTH2_PROPERTY_NAMES : IdentityProviderPropertyName[] = [
    'clientId',
    'clientSecret',
    'tokenUrl',
    'tokenRevokeUrl',
    'authorizeUrl',
    'userInfoUrl',
    'scope',
    'requiredAmr',
    'requiredAcr',
    ...IDENTITY_PROVIDER_ENROLLMENT_PROPERTY_NAMES,
];

/**
 * The settings of each protocol, stored next to the provider row
 * rather than as columns.
 */
export const IDENTITY_PROVIDER_PROPERTY_NAMES : Record<`${IdentityProviderProtocol}`, IdentityProviderPropertyName[]> = {
    [IdentityProviderProtocol.OAUTH2]: IDENTITY_PROVIDER_OAUTH2_PROPERTY_NAMES,
    [IdentityProviderProtocol.OIDC]: IDENTITY_PROVIDER_OAUTH2_PROPERTY_NAMES,
    [IdentityProviderProtocol.LDAP]: [
        'url',
        'timeout',
        'startTls',
        'tls',
        'baseDn',
        'user',
        'password',
        'userBaseDn',
        'userFilter',
        'userNameAttribute',
        'userMailAttribute',
        'userDisplayNameAttribute',
        'groupBaseDn',
        'groupFilter',
        'groupNameAttribute',
        'groupClass',
        'groupMemberAttribute',
        'groupMemberUserAttribute',
        ...IDENTITY_PROVIDER_ENROLLMENT_PROPERTY_NAMES,
    ],
};

export const IDENTITY_PROVIDER_PROPERTY_NAMES_ALL : IdentityProviderPropertyName[] = [
    ...new Set(Object.values(IDENTITY_PROVIDER_PROPERTY_NAMES).flat()),
];
