/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { JWTClaims } from '../json-web-token/index.ts';
import type { OpenIDClaims } from '../openid/claims.ts';
import type { OAuth2SubKind, OAuth2TokenKind } from './constants.ts';

export type OAuth2TokenGrantResponse = {
    access_token: string,

    refresh_token?: string,

    refresh_token_expires_in?: number,

    expires_in?: number,

    token_type: string,

    /**
     * RFC 8693 §2.2.1: the type of the token in `access_token`.
     */
    issued_token_type?: string,

    id_token?: string,

    mac_key?: string,

    mac_algorithm?: string,

    scope?: string
};

export type OAuth2TokenPayload = JWTClaims & {
    /**
     * RFC 7800 / RFC 8705 proof-of-possession confirmation. A TLS-bound
     * token carries the base64url SHA-256 thumbprint of its leaf certificate.
     */
    cnf?: OAuth2TokenConfirmation,

    /**
     * Associated session.
     */
    session_id?: string,

    /**
     * OIDC session identifier claim (id_token) — mirrors session_id. Enables
     * RP-initiated / back-channel logout to target the session.
     */
    sid?: string,

    /**
     * OIDC id_token claim: time of the End-User authentication (epoch seconds),
     * i.e. the session's creation time — NOT the token issuance time.
     */
    auth_time?: number,

    /**
     * OIDC Core §2 / RFC 8176: authentication method references — HOW the
     * subject authenticated (e.g. ['pwd'], ['pwd','otp'], ['ext']). Rides
     * every token kind, not only the id_token, so resource servers can read
     * the method without parsing an id_token.
     */
    amr?: string[],

    /**
     * OIDC Core §2: authentication context class reference — the satisfied
     * assurance level (urn:authup:pwd | urn:authup:mfa).
     */
    acr?: string,

    /**
     * Token type
     */
    kind?: `${OAuth2TokenKind}`,

    /**
     * Self: Subject type (user | client)
     */
    sub_kind?: `${OAuth2SubKind}`,

    /**
     * Scopes (e.g. "scope1 scope2")
     */
    scope?: string,

    /**
     * client id
     */
    client_id?: string,

    /**
     * Self: the name of the client `client_id` names, at the time of issue
     */
    client_name?: string,

    /**
     * Self: realm_id
     */
    realm_id?: string,

    /**
     * Self: realm_name
     */
    realm_name?: string,

    /**
     * Self: remote address
     */
    remote_address?: string

    /**
     * Self: user agent
     */
    user_agent?: string,

    /**
     * Realm-scoped role claims (roles where realm_id matches a realm).
     */
    realm_access?: OAuth2AccessGrantClaim,

    /**
     * Global role claims (roles whose realm_id is null or missing).
     */
    global_access?: OAuth2AccessGrantClaim,

    /**
     * Refresh tokens: jti of the previous refresh token in the rotation chain
     * (informational — the auth_session_tokens row is authoritative for lineage).
     */
    parent_id?: string,

    /**
     * Access tokens: jti of the refresh token this access token was issued
     * alongside (drives chain-aware access-token revocation).
     */
    refresh_token_id?: string,

    /**
     * Capability tokens: the delegated capability entries. Opaque to authup
     * beyond the type segment.
     */
    cap?: string[],

    /**
     * RFC 8693 §4.1: the party acting on behalf of `sub`.
     */
    act?: OAuth2TokenActor
};

export type OAuth2TokenActor = {
    sub: string,
    sub_kind?: string,
};

export type OAuth2TokenConfirmation = {
    'x5t#S256': string,
};

export type OAuth2AccessGrantClaim = {
    roles: string[]
};

/**
 * One entry of the identity's GRANT list, as the introspection endpoints
 * report it under `permissions`: one entry per grant, so a namespace may
 * repeat when the identity holds it through several junction rows.
 * `realm_scope` and `policies` pair with the catalog `GET /authorization`
 * serves: the reach is the grant's own, the ids name policy trees of that
 * catalog.
 */
export type OAuth2TokenPermission = {
    name: string,
    realm_id?: string | null,
    client_id?: string | null,
    realm_scope?: 'none' | 'own' | 'ownOrNull' | 'any',
    policies?: string[],
};

/**
 * The endpoint answers with the token's own payload plus the subject's OpenID
 * claims, so both are declared. Without the claim set they were reachable only
 * through `JWTClaims`' index signature, which types every one of them `any`:
 * a renamed or mistyped claim compiled and failed at runtime (#3518).
 *
 * `OpenIDClaims` rather than `OpenIDTokenPayload`, because that type lives in a
 * module importing this one.
 */
export type OAuth2TokenIntrospectionResponse = OAuth2TokenPayload & OpenIDClaims & {
    active: boolean,
    permissions?: OAuth2TokenPermission[]
};

export type OAuth2JsonWebKey = {
    alg: string,
    kid: string,
    x5c?: string[],
    'x5t#S256'?: string,
    crv?: string;
    d?: string;
    dp?: string;
    dq?: string;
    e?: string;
    k?: string;
    kty?: string;
    n?: string;
    p?: string;
    q?: string;
    qi?: string;
    x?: string;
    y?: string;
    [key: string]: unknown;
};
