/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * The confidential system client provisioned for the master realm.
 */
export const CLIENT_SYSTEM_NAME = 'system';

/**
 * The public OAuth2 client provisioned for every realm for authup's own
 * admin console (apps/client-admin-console).
 */
export const CLIENT_ADMIN_CONSOLE_NAME = 'admin-console';

/**
 * The public OAuth2 client provisioned for every realm for authup's
 * account self-service surface (served by server-core).
 */
export const CLIENT_ACCOUNT_CONSOLE_NAME = 'account-console';

/**
 * How an OAuth client authenticates at the token endpoint.
 */
export enum ClientAuthMethod {
    NONE = 'none',
    SECRET = 'secret',
    TLS = 'tls',
}

/**
 * How access and refresh tokens issued to an OAuth client are sender-bound.
 */
export enum ClientTokenBindingMethod {
    NONE = 'none',
    TLS = 'tls',
}

export const CLIENT_CERTIFICATE_URI_PREFIX = 'urn:authup:client:';

/**
 * Client names that are reserved for system-provisioned (built_in)
 * clients. API callers must not create or rename a client to one of
 * these — provisioning bypasses the API and is unaffected.
 */
export const CLIENT_RESERVED_NAMES = [
    CLIENT_SYSTEM_NAME,
    CLIENT_ADMIN_CONSOLE_NAME,
    CLIENT_ACCOUNT_CONSOLE_NAME,
];

/**
 * How a confidential client's secret is stored at rest. Encoded on the
 * entity as the two flags `secretHashed` / `secretEncrypted` (never both).
 */
export enum ClientSecretMode {
    PLAIN = 'plain',
    HASHED = 'hashed',
    ENCRYPTED = 'encrypted',
}

/**
 * Validation issue codes of the client's URL constraints. They share the
 * `validup` translation namespace with validup's own vocabulary, so none
 * may take a vocabulary code's name. A constraint shared by several fields
 * has one code.
 */
export enum ClientIssueCode {
    URL_USERINFO = 'url_userinfo',

    REDIRECT_URI_SCHEME_UNSAFE = 'redirect_uri_scheme_unsafe',
    REDIRECT_URI_HOST_GLOBSTAR = 'redirect_uri_host_globstar',

    BACKCHANNEL_LOGOUT_URI_SCHEME_UNSUPPORTED = 'backchannel_logout_uri_scheme_unsupported',
    BACKCHANNEL_LOGOUT_URI_PATTERN = 'backchannel_logout_uri_pattern',
    BACKCHANNEL_LOGOUT_URI_LIST = 'backchannel_logout_uri_list',
}
