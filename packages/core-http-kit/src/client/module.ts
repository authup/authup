/*
 * Copyright (c) 2022-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { Client as BaseClient, HookName, isClientError } from 'hapic';
import { buildURL } from '@authup/kit';
import type { OAuth2JsonWebKey, OpenIDProviderMetadata } from '@authup/specs';
import {
    AccountAPI,
    AuthZENAPI,
    AuthorizationAPI,
    ClientAPI,
    ClientCertificateIdentityAPI,
    ClientPermissionAPI,
    ClientRoleAPI,
    ClientScopeAPI,
    ClientTokenExchangeCapabilityAPI,
    ConsentAPI,
    EventAPI,
    IdentityProviderAPI,
    IdentityProviderAccountAPI,
    IdentityProviderRoleMappingAPI,
    KeyAPI,
    OAuth2AuthorizeAPI,
    OAuth2DeviceAuthorizationAPI,
    OAuth2TokenAPI,
    OAuth2UserInfoAPI,
    PathAPI,
    PermissionAPI,
    PermissionPolicyAPI,
    PolicyAPI,
    RealmAPI,
    RoleAPI,
    RoleAttributeAPI,
    RolePermissionAPI,
    SchemaAPI,
    ScopeAPI,
    SessionAPI,
    SessionTokenAPI,
    StatusAPI,
    TrustAnchorAPI,
    UserAPI,
    UserAttributeAPI,
    UserAuthenticatorAPI,
    UserPermissionAPI,
    UserRoleAPI,
} from '../domains/index.ts';
import type { APIRequestOptions, OAuth2APIOptions } from '../domains/index.ts';
import { buildRequestConfig } from '../domains/utils.ts';
import { encodePathSegment, stripClientErrorRequest } from '../helpers/index.ts';
import type { ClientOptions, IClient } from './type.ts';

export class Client extends BaseClient implements IClient {
    public readonly account : AccountAPI;

    public readonly authorization : AuthorizationAPI;

    public readonly authzen : AuthZENAPI;

    public readonly token : OAuth2TokenAPI;

    public readonly authorize : OAuth2AuthorizeAPI;

    public readonly client : ClientAPI;

    public readonly clientPermission : ClientPermissionAPI;

    public readonly clientRole : ClientRoleAPI;

    public readonly clientScope : ClientScopeAPI;

    public readonly clientCertificateIdentity : ClientCertificateIdentityAPI;

    public readonly clientTokenExchangeCapability : ClientTokenExchangeCapabilityAPI;

    public readonly consent : ConsentAPI;

    public readonly deviceAuthorization : OAuth2DeviceAuthorizationAPI;

    public readonly event : EventAPI;

    public readonly identityProvider : IdentityProviderAPI;

    public readonly identityProviderAccount : IdentityProviderAccountAPI;

    public readonly identityProviderRoleMapping : IdentityProviderRoleMappingAPI;

    public readonly key : KeyAPI;

    public readonly path : PathAPI;

    public readonly policy: PolicyAPI;

    public readonly permission : PermissionAPI;

    public readonly permissionPolicy : PermissionPolicyAPI;

    public readonly realm : RealmAPI;

    public readonly role : RoleAPI;

    public readonly roleAttribute : RoleAttributeAPI;

    public readonly rolePermission : RolePermissionAPI;

    public readonly schema : SchemaAPI;

    public readonly scope: ScopeAPI;

    public readonly session : SessionAPI;

    public readonly sessionToken : SessionTokenAPI;

    public readonly status : StatusAPI;

    public readonly trustAnchor : TrustAnchorAPI;

    public readonly user : UserAPI;

    public readonly userInfo : OAuth2UserInfoAPI;

    public readonly userAttribute: UserAttributeAPI;

    public readonly userAuthenticator: UserAuthenticatorAPI;

    public readonly userPermission : UserPermissionAPI;

    public readonly userRole : UserRoleAPI;

    /**
     * Errors escape with the request reduced to method and url
     * (`stripClientErrorRequest`). A caller's own `errorTransform` replaces
     * it; `(error) => error` keeps the request whole.
     */
    constructor(config: ClientOptions = {}) {
        super({
            ...config,
            errorTransform: config.errorTransform ?? stripClientErrorRequest,
        });

        const options : OAuth2APIOptions = {
            authorizationEndpoint: 'authorize',
            deviceAuthorizationEndpoint: 'device_authorization',
            introspectionEndpoint: 'token/introspect',
            tokenEndpoint: 'token',
            userinfoEndpoint: 'userinfo',
        };

        const baseURL = this.getBaseURL();

        if (typeof baseURL === 'string') {
            const keys = Object.keys(options) as (keyof OAuth2APIOptions)[];

            for (const key of keys) {
                const value = options[key];

                if (typeof value === 'string') {
                    (options as Record<string, any>)[key] = buildURL(baseURL, value).href;
                }
            }
        }

        this.authorize = new OAuth2AuthorizeAPI({
            client: this,
            options,
        });
        this.token = new OAuth2TokenAPI({
            client: this,
            options,
        });

        this.account = new AccountAPI({ client: this });
        this.authorization = new AuthorizationAPI({ client: this });
        this.authzen = new AuthZENAPI({ client: this });

        this.client = new ClientAPI({ client: this });
        this.clientCertificateIdentity = new ClientCertificateIdentityAPI({ client: this });
        this.clientPermission = new ClientPermissionAPI({ client: this });
        this.clientRole = new ClientRoleAPI({ client: this });
        this.clientScope = new ClientScopeAPI({ client: this });
        this.clientTokenExchangeCapability = new ClientTokenExchangeCapabilityAPI({ client: this });

        this.consent = new ConsentAPI({ client: this });

        this.deviceAuthorization = new OAuth2DeviceAuthorizationAPI({
            client: this,
            options,
        });

        this.event = new EventAPI({ client: this });

        this.identityProvider = new IdentityProviderAPI({ client: this });
        this.identityProviderAccount = new IdentityProviderAccountAPI({ client: this });
        this.identityProviderRoleMapping = new IdentityProviderRoleMappingAPI({ client: this });

        this.key = new KeyAPI({ client: this });
        this.path = new PathAPI({ client: this });
        this.policy = new PolicyAPI({ client: this });
        this.permission = new PermissionAPI({ client: this });
        this.permissionPolicy = new PermissionPolicyAPI({ client: this });

        this.realm = new RealmAPI({ client: this });


        this.role = new RoleAPI({ client: this });
        this.roleAttribute = new RoleAttributeAPI({ client: this });
        this.rolePermission = new RolePermissionAPI({ client: this });

        this.schema = new SchemaAPI({ client: this });
        this.scope = new ScopeAPI({ client: this });

        this.session = new SessionAPI({ client: this });
        this.sessionToken = new SessionTokenAPI({ client: this });

        this.status = new StatusAPI({ client: this });

        this.trustAnchor = new TrustAnchorAPI({ client: this });

        this.user = new UserAPI({ client: this });

        this.userInfo = new OAuth2UserInfoAPI({
            client: this,
            options,
        });
        this.userAttribute = new UserAttributeAPI({ client: this });
        this.userAuthenticator = new UserAuthenticatorAPI({ client: this });
        this.userPermission = new UserPermissionAPI({ client: this });
        this.userRole = new UserRoleAPI({ client: this });

        this.on(HookName.RESPONSE_ERROR, ((error) => {
            if (
                isClientError(error) &&
                error.response &&
                error.response.data &&
                    typeof error.response.data.message === 'string'
            ) {
                error.message = error.response.data.message;
            }

            throw error;
        }));
    }

    async getJwks(options?: APIRequestOptions) : Promise<{ keys: OAuth2JsonWebKey[] }> {
        const response = await this.get('jwks', buildRequestConfig(options));

        return response.data;
    }

    async getJwk(id: string, realmId?: string, options?: APIRequestOptions) : Promise<OAuth2JsonWebKey> {
        const path = `jwks/${encodePathSegment(id)}`;
        const response = await this.get(
            realmId ? `realms/${encodePathSegment(realmId)}/${path}` : path,
            buildRequestConfig(options),
        );

        return response.data;
    }

    async getWellKnownOpenIDConfiguration(options?: APIRequestOptions) : Promise<OpenIDProviderMetadata> {
        const response = await this.get('/.well-known/openid-configuration', buildRequestConfig(options));

        return response.data;
    }
}
