/*
 * Copyright (c) 2023.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

export enum EntityType {
    CLIENT = 'client',
    CLIENT_CERTIFICATE_IDENTITY = 'clientCertificateIdentity',
    CLIENT_PERMISSION = 'clientPermission',
    CLIENT_ROLE = 'clientRole',
    CLIENT_SCOPE = 'clientScope',
    CLIENT_TOKEN_EXCHANGE_CAPABILITY = 'clientTokenExchangeCapability',
    CONSENT = 'consent',
    EVENT = 'event',
    EVENT_REFERENCE = 'eventReference',
    IDENTITY_PROVIDER = 'identityProvider',
    IDENTITY_PROVIDER_ACCOUNT = 'identityProviderAccount',
    IDENTITY_PROVIDER_ATTRIBUTE = 'identityProviderAttribute',
    IDENTITY_PROVIDER_ATTRIBUTE_MAPPING = 'identityProviderAttributeMapping',
    IDENTITY_PROVIDER_PERMISSION_MAPPING = 'identityProviderPermissionMapping',
    IDENTITY_PROVIDER_ROLE_MAPPING = 'identityProviderRoleMapping',
    KEY = 'key',
    PATH = 'path',
    POLICY = 'policy',
    POLICY_ATTRIBUTE = 'policyAttribute',
    PERMISSION = 'permission',
    PERMISSION_POLICY = 'permissionPolicy',
    REALM = 'realm',
    ROLE = 'role',
    ROLE_ATTRIBUTE = 'roleAttribute',
    ROLE_PERMISSION = 'rolePermission',
    SCOPE = 'scope', // todo: add
    SESSION = 'session',
    SESSION_TOKEN = 'sessionToken',
    TRUST_ANCHOR = 'trustAnchor',
    USER = 'user',
    USER_ATTRIBUTE = 'userAttribute',
    USER_AUTHENTICATOR = 'userAuthenticator',
    USER_PERMISSION = 'userPermission',
    USER_ROLE = 'userRole',
}

export enum EntityDefaultEventName {
    CREATED = 'created',
    DELETED = 'deleted',
    UPDATED = 'updated',
}
