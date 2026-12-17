/*
 * Copyright (c) 2023-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityTypeMap } from '@authup/core-kit';
import type { ObjectLiteral } from '@authup/kit';
import type { OAuth2JsonWebKey, OpenIDProviderMetadata } from '@authup/specs';
import type { ClientOptionsInput, IClient as IBaseClient } from 'hapic';
import type {
    APIRequestOptions,
    IAccountAPI,
    IAuthZENAPI,
    IAuthorizationAPI,
    IClientAPI,
    IClientCertificateIdentityAPI,
    IClientPermissionAPI,
    IClientRoleAPI,
    IClientScopeAPI,
    IClientTokenExchangeCapabilityAPI,
    IConsentAPI,
    IEntityAPI,
    IEntitySchemaAPI,
    IEntityStatsAPI,
    IEventAPI,
    IIdentityProviderAPI,
    IIdentityProviderAccountAPI,
    IIdentityProviderRoleMappingAPI,
    IKeyAPI,
    IOAuth2AuthorizeAPI,
    IOAuth2DeviceAuthorizationAPI,
    IOAuth2TokenAPI,
    IOAuth2UserInfoAPI,
    IPathAPI,
    IPermissionAPI,
    IPermissionPolicyAPI,
    IPolicyAPI,
    IRealmAPI,
    IRoleAPI,
    IRoleAttributeAPI,
    IRolePermissionAPI,
    ISchemaAPI,
    IScopeAPI,
    ISessionAPI,
    ISessionTokenAPI,
    IStatusAPI,
    ITrustAnchorAPI,
    IUserAPI,
    IUserAttributeAPI,
    IUserAuthenticatorAPI,
    IUserPermissionAPI,
    IUserRoleAPI,
} from '../domains/index.ts';

export type ClientOptions = ClientOptionsInput;

/**
 * Replaceable contract of the authup HTTP client: the base transport
 * surface plus every sub-API behind its interface. Implemented by
 * `Client`; any test double satisfying it can substitute.
 */
export interface IClient extends IBaseClient {
    /**
     * The caller's own session, over whichever credential the request carries
     * (plan 088): `GET /sessions/@me/introspect` for the context a console
     * hydrates from, `DELETE /sessions/@me` to end it.
     */
    readonly account : IAccountAPI;

    /**
     * The caller's own authorization document: the identity, every permission
     * it holds with the grants behind it, and the policy trees those reference.
     */
    readonly authorization : IAuthorizationAPI;

    /**
     * The AuthZEN 1.0 decision point: decisions about any identity of this
     * authup, asked by a resource server or another policy enforcement point.
     */
    readonly authzen : IAuthZENAPI;

    readonly authorize : IOAuth2AuthorizeAPI;

    readonly client : IClientAPI;

    readonly clientPermission : IClientPermissionAPI;

    readonly clientRole : IClientRoleAPI;

    readonly clientScope : IClientScopeAPI;

    readonly clientCertificateIdentity : IClientCertificateIdentityAPI;

    readonly clientTokenExchangeCapability : IClientTokenExchangeCapabilityAPI;

    readonly consent : IConsentAPI;

    /**
     * The RFC 8628 device authorization flow: `create` is the device's own
     * request, `lookup` / `approve` / `deny` are the bearer-gated calls of
     * the hosted device page.
     */
    readonly deviceAuthorization : IOAuth2DeviceAuthorizationAPI;

    readonly event : IEventAPI;

    readonly identityProvider : IIdentityProviderAPI;

    readonly identityProviderAccount : IIdentityProviderAccountAPI;

    readonly identityProviderRoleMapping : IIdentityProviderRoleMappingAPI;

    readonly key : IKeyAPI;

    /**
     * The realm's folder tree: one segment `name` per folder, the full
     * slash `path` derived by the server from the parent chain.
     */
    readonly path : IPathAPI;

    readonly permission : IPermissionAPI;

    readonly permissionPolicy : IPermissionPolicyAPI;

    readonly policy : IPolicyAPI;

    readonly realm : IRealmAPI;

    readonly role : IRoleAPI;

    readonly roleAttribute : IRoleAttributeAPI;

    readonly rolePermission : IRolePermissionAPI;

    /**
     * The queryable vocabulary of every registered entity: which columns may
     * be projected, filtered and sorted on, which relations traversed, and
     * the pagination bound. Gated behind `querySchemaDiscoveryEnabled` —
     * a deployment that closed the surface answers 404.
     */
    readonly schema : ISchemaAPI;

    readonly scope : IScopeAPI;

    readonly session : ISessionAPI;

    readonly sessionToken : ISessionTokenAPI;

    readonly status : IStatusAPI;

    readonly token : IOAuth2TokenAPI;

    readonly trustAnchor : ITrustAnchorAPI;

    readonly user : IUserAPI;

    readonly userAttribute : IUserAttributeAPI;

    readonly userAuthenticator : IUserAuthenticatorAPI;

    readonly userInfo : IOAuth2UserInfoAPI;

    readonly userPermission : IUserPermissionAPI;

    readonly userRole : IUserRoleAPI;

    getJwks(options?: APIRequestOptions) : Promise<{ keys: OAuth2JsonWebKey[] }>;

    getJwk(id: string, realmId?: string, options?: APIRequestOptions) : Promise<OAuth2JsonWebKey>;

    getWellKnownOpenIDConfiguration(options?: APIRequestOptions) : Promise<OpenIDProviderMetadata>;
}

/**
 * Client properties exposing an entity API, keyed by entity type.
 * Derived — a sub-API whose property name matches an `EntityTypeMap`
 * key is part of the registry automatically.
 */
export type ClientEntityAPIKey = keyof IClient & keyof EntityTypeMap;

/**
 * The surface an entity API resolved by entity-type string offers:
 * per-verb optional, since not every entity API supports every CRUD
 * verb (sessions/events are read(+delete)-only, junctions carry no
 * update, ...). Callers guard per method.
 */
export type EntityAPIDispatch<T extends ObjectLiteral> = Partial<
    IEntityAPI<T, any, any> &
    IEntityStatsAPI<T, any, any> &
    IEntitySchemaAPI
>;

export type ClientEntityAPIRegistry = {
    [K in ClientEntityAPIKey]: EntityAPIDispatch<EntityTypeMap[K]>
};
