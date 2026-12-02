/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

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
