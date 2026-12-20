/*
 * Copyright (c) 2022-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

export enum OAuth2TokenGrant {
    AUTHORIZATION_CODE = 'authorization_code',
    CLIENT_CREDENTIALS = 'client_credentials',
    /**
     * RFC 8628 §3.4 device authorization grant.
     */
    DEVICE_CODE = 'urn:ietf:params:oauth:grant-type:device_code',
    PASSWORD = 'password',
    REFRESH_TOKEN = 'refresh_token',
    /**
     * RFC 8693 token exchange, restricted to delegated capability tokens.
     */
    TOKEN_EXCHANGE = 'urn:ietf:params:oauth:grant-type:token-exchange',
}

/**
 * RFC 8693 §3 token type identifiers.
 */
export enum OAuth2TokenTypeIdentifier {
    ACCESS_TOKEN = 'urn:ietf:params:oauth:token-type:access_token',
    JWT = 'urn:ietf:params:oauth:token-type:jwt',
}

export enum OAuth2TokenKind {
    ACCESS = 'access_token',
    ID_TOKEN = 'id_token',
    REFRESH = 'refresh_token',
    /**
     * Short-lived "MFA-pending" login ticket (Auth0 `mfa_token` precedent):
     * issued by the password grant when the second factor cannot ride the
     * single POST (email / WebAuthn). Default-denied as a bearer everywhere —
     * only the challenge routes opt in.
     */
    MFA = 'mfa_token',
    /**
     * OIDC Back-Channel Logout 1.0 logout token: pushed to a client's
     * registered back-channel logout URI when a session ends. Never a
     * bearer, so the authorization middleware and the adapters deny it
     * like every non-access kind.
     */
    LOGOUT = 'logout_token',
    /**
     * Delegated, audience-bound capability token issued by the RFC 8693
     * grant. Verified locally by the resource server it names, never a
     * bearer for authup or any other audience, so the authorization
     * middleware and the adapters deny it like every non-access kind.
     */
    CAPABILITY = 'capability_token',
}

export enum OAuth2SubKind {
    CLIENT = 'client',
    USER = 'user',
}

export enum OAuth2AuthorizationResponseType {
    NONE = 'none',
    CODE = 'code',
    TOKEN = 'token',
    ID_TOKEN = 'id_token',
}

export enum OAuth2AuthorizationCodeChallengeMethod {
    SHA_256 = 'S256',
}

/**
 * OIDC Core 1.0 §3.1.2.1 `prompt` values.
 */
export enum OAuth2AuthorizationPrompt {
    NONE = 'none',
    LOGIN = 'login',
    CONSENT = 'consent',
    SELECT_ACCOUNT = 'select_account',
}

/**
 * `ui_color_mode` values: authup's own companion to the OIDC `ui_locales`
 * request parameter, advertised as `ui_color_modes_supported`.
 *
 * One value rather than a preference list, since a color mode has nothing to
 * negotiate. `system` means the visitor's device decides, which is also what
 * the hosted pages fall back to.
 */
export enum OAuth2UIColorMode {
    LIGHT = 'light',
    DARK = 'dark',
    SYSTEM = 'system',
}

/**
 * @see https://datatracker.ietf.org/doc/html/rfc6749#section-5.2
 */
export enum OAuth2ErrorCode {
    INVALID_REQUEST = 'invalid_request',

    INVALID_CLIENT = 'invalid_client',

    INVALID_GRANT = 'invalid_grant',

    UNAUTHORIZED_CLIENT = 'unauthorized_client',

    UNSUPPORTED_GRANT_TYPE = 'unsupported_grant_type',

    UNSUPPORTED_RESPONSE_TYPE = 'unsupported_response_type',

    INVALID_SCOPE = 'invalid_scope',

    INSUFFICIENT_SCOPE = 'insufficient_scope',

    SERVER_ERROR = 'server_error',

    /**
     * OIDC Core 1.0 §3.1.2.6 — the End-User is required to authenticate.
     * Used when the authenticated identity may not proceed with the
     * authorization request (e.g. realm mismatch, or prompt=login/max_age).
     */
    LOGIN_REQUIRED = 'login_required',

    /**
     * OIDC Core 1.0 §3.1.2.6 — interaction is required but prompt=none forbade it.
     */
    INTERACTION_REQUIRED = 'interaction_required',

    /**
     * OIDC Core 1.0 §3.1.2.6 — account selection is required (prompt=select_account
     * with prompt=none, or the server cannot determine the account).
     */
    ACCOUNT_SELECTION_REQUIRED = 'account_selection_required',

    /**
     * OIDC Core 1.0 §3.1.2.6 — consent is required but prompt=none forbade it.
     */
    CONSENT_REQUIRED = 'consent_required',

    /**
     * OIDC Core 1.0 §3.1.2.6: the `request` parameter is not supported.
     */
    REQUEST_NOT_SUPPORTED = 'request_not_supported',

    /**
     * OIDC Core 1.0 §3.1.2.6: the `request_uri` parameter is not supported.
     */
    REQUEST_URI_NOT_SUPPORTED = 'request_uri_not_supported',

    /**
     * Authup extension (Auth0 precedent) — the subject must present a
     * second factor to continue. Distinct from login_required so RPs can
     * tell "log in again" from "complete the MFA challenge".
     */
    MFA_REQUIRED = 'mfa_required',

    /**
     * RFC 6749 §4.1.2.1 — the resource owner or authorization server
     * denied the request.
     */
    ACCESS_DENIED = 'access_denied',

    /**
     * RFC 8628 §3.5: the device code is still awaiting the user's decision.
     */
    AUTHORIZATION_PENDING = 'authorization_pending',

    /**
     * RFC 8628 §3.5: the device polled inside the interval.
     */
    SLOW_DOWN = 'slow_down',

    /**
     * RFC 8628 §3.5: the device code has expired.
     */
    EXPIRED_TOKEN = 'expired_token',

    /**
     * RFC 8693 §2.2.2: the requested audience or capability is not allowed
     * for the client.
     */
    INVALID_TARGET = 'invalid_target',
}

/**
 * RFC 8176 authentication method reference values emitted in the `amr`
 * claim (plus the authup-local `ext` — RFC 8176 registers no value for
 * "federated identity provider").
 */
export enum OAuth2AuthenticationMethodReference {
    PASSWORD = 'pwd',
    OTP = 'otp',
    EXTERNAL = 'ext',
}

/**
 * The two coarse assurance levels emitted in / accepted for the `acr`
 * claim (urn-style — OIDC Core reserves the bare "0"). Deliberately NOT
 * a level DSL.
 */
export enum OAuth2AuthenticationContextClass {
    PASSWORD = 'urn:authup:pwd',
    MFA = 'urn:authup:mfa',
}
