/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IPermissionProvider, PermissionPolicyBinding } from '@authup/access';
import { PermissionEvaluator } from '@authup/access';
import type { Client, Session, User } from '@authup/core-kit';
import {
    ClientAuthMethod,
    IdentityType,
    REALM_MASTER_NAME,
    ScopeName,
} from '@authup/core-kit';
import { AuthHeaderError } from '@authup/errors';
import type { Result } from '@authup/kit';
import type { Logger } from '@authup/server-kit';
import { useRequestCookie } from '@routup/basic/cookie';
import type { OAuth2TokenPayload } from '@authup/specs';
import {
    JWTError,
    OAuth2SubKind,
    OAuth2TokenKind,
    deserializeOAuth2Scope,
} from '@authup/specs';
import type { IAppEvent } from 'routup';
import {
    AuthorizationHeaderType,
    type BasicAuthorizationHeader,
    type BearerAuthorizationHeader,
    parseAuthorizationHeader,
} from 'hapic';
import { buildSessionCookieName, setSessionCookie } from '../../../cookie/index.ts';
import {
    ClientAuthenticator,
    PolicyEngine,
    SESSION_REFRESH_THROTTLE,
    SYSTEM_CLIENT_SCOPE_NAMES,
    UserAuthenticator,
    assertClientCertificateEvidenceValidForBinding,
    isTokenSession,
    isTokenSubjectActive,
} from '../../../../../core/index.ts';
import type {
    ClientCertificateEvidence,
    ICredentialsAuthenticator,
    IIdentityPermissionProvider,
    IIdentityResolver,
    IOAuth2TokenVerifier,
    IPolicyTypeRegistry,
    ISessionManager,
    ISessionRepository,
    IUserAuthenticatorRepository,
} from '../../../../../core/index.ts';
import type { RequestGrantsResolver } from '../../../request/index.ts';
import {
    RequestIdentity,
    RequestPermissionEvaluator,
    extractClientCertificateEvidence,
    getRequestRealmId,
    isSameOriginRequest,
    readForwardAuthParameters,
    setRequestBodyToken,
    setRequestForwardAuthClient,
    setRequestForwardAuthRefusal,
    setRequestGrantsResolver,
    setRequestIdentity,
    setRequestMfaLoginTicket,
    setRequestPermissionEvaluator,
    setRequestScopes,
    setRequestSessionId,
    setRequestToken,
    setRequestTokenPayload,
    useRequestTokenPayload,
} from '../../../request/index.ts';
import { describeCertificate, isForwardAuthPath } from './forward-auth.ts';
import { isOAuth2IssuancePath } from './issuance.ts';
import { readUserInfoBodyToken } from './userinfo.ts';
import type {
    HTTPAuthorizationMiddlewareContext,
    HTTPAuthorizationMiddlewareOptions,
    HTTPForwardAuthContext,
} from './types.ts';

const runSymbol = Symbol('RAuthorizationMiddlewareRun');

export class AuthorizationMiddleware {
    protected options: HTTPAuthorizationMiddlewareOptions;

    // --------------------------------------

    protected oauth2TokenVerifier: IOAuth2TokenVerifier;

    protected permissionProvider: IPermissionProvider;

    protected policyTypes: IPolicyTypeRegistry;

    protected identityPermissionProvider: IIdentityPermissionProvider;

    // --------------------------------------

    protected identityResolver: IIdentityResolver;

    protected sessionManager : ISessionManager;

    protected sessionRepository : ISessionRepository;

    protected logger? : Logger;

    protected forwardAuth? : HTTPForwardAuthContext;

    // --------------------------------------

    protected clientAuthenticator : ICredentialsAuthenticator<Client>;

    protected userAuthenticator : ICredentialsAuthenticator<User>;

    protected userAuthenticatorRepository? : Pick<IUserAuthenticatorRepository, 'hasConfirmedByUser'>;

    // --------------------------------------

    constructor(ctx: HTTPAuthorizationMiddlewareContext) {
        this.options = ctx.options || {};

        this.identityResolver = ctx.identityResolver;
        this.sessionManager = ctx.sessionManager;
        this.sessionRepository = ctx.sessionRepository;
        this.logger = ctx.logger;
        this.forwardAuth = ctx.forwardAuth;

        this.clientAuthenticator = new ClientAuthenticator(ctx.identityResolver, { cipher: ctx.cipher });
        this.userAuthenticator = new UserAuthenticator(ctx.identityResolver);
        this.userAuthenticatorRepository = ctx.userAuthenticatorRepository;

        this.oauth2TokenVerifier = ctx.oauth2TokenVerifier;

        this.permissionProvider = ctx.permissionProvider;
        this.policyTypes = ctx.policyTypes;
        this.identityPermissionProvider = ctx.identityPermissionProvider;
    }

    // --------------------------------------

    async run(event: IAppEvent): Promise<void> {
        // routup's dispatch walk re-enters earlier middlewares once per
        // remaining match when no handler produces a response — exponentially
        // (routup/routup#946), so an unmatched authenticated request re-ran
        // this middleware ~100+ times, re-verifying Basic credentials (bcrypt)
        // on every re-entry (~4s per 404). Authorization is a pure function of
        // the request: the first run's settlement — including a rejection —
        // is authoritative, so memoize the promise on the request store (the
        // store is shared by every re-entry of the same request).
        const pending = event.store[runSymbol] as Promise<void> | undefined;

        if (pending) {
            return pending;
        }

        const promise = this.runInner(event);

        event.store[runSymbol] = promise;

        return promise;
    }

    protected async runInner(event: IAppEvent): Promise<void> {
        // Per request, because what a subject holds depends on the token it
        // presents (#3597): the evaluator is handed the request's grants.
        const grants = this.createGrantsResolver(event);

        setRequestGrantsResolver(event, grants);

        const requestAccessContext = new RequestPermissionEvaluator(
            event,
            new PermissionEvaluator({
                provider: this.permissionProvider,
                policyEngine: new PolicyEngine(this.policyTypes),
                realmId: null,
                clientId: null,
            }),
        );

        setRequestPermissionEvaluator(event, requestAccessContext);

        // Ahead of every other way to authenticate: the request being checked
        // brings headers and cookies meant for the API behind the proxy.
        if (this.forwardAuth && isForwardAuthPath(event.path)) {
            await this.runForwardAuth(event, this.forwardAuth);

            return;
        }

        const headerValue = event.headers.get('authorization');

        if (!headerValue) {
            const token = await readUserInfoBodyToken(event);

            if (token) {
                setRequestBodyToken(event);
                await this.verifyBearerAuthorizationHeader(event, { type: AuthorizationHeaderType.BEARER, token });

                return;
            }

            // The bearer/Basic path is untouched, and the header keeps
            // winning: the cookie is only consulted when the request presents
            // no credential of its own.
            await this.runCookieSession(event);

            return;
        }

        const header = parseAuthorizationHeader(headerValue);

        if (header.type === AuthorizationHeaderType.BEARER) {
            await this.verifyBearerAuthorizationHeader(event, header);

            return;
        }

        if (header.type === AuthorizationHeaderType.BASIC) {
            await this.verifyBasicAuthorizationHeader(event, header);

            return;
        }

        throw AuthHeaderError.unsupportedType(header.type);
    }

    /**
     * Resolves the client a certificate proves. A refusal leaves the request
     * anonymous, which the endpoint answers with 401; a failing lookup is
     * raised, so it never reads as an untrusted certificate.
     */
    protected async runForwardAuth(event: IAppEvent, ctx: HTTPForwardAuthContext): Promise<void> {
        let evidence : ClientCertificateEvidence | undefined;

        const refuse = (reason: string) => {
            const certificate = evidence ? ` ${describeCertificate(evidence)}.` : '';

            setRequestForwardAuthRefusal(event, `${reason}.${certificate}`);
        };

        try {
            evidence = await extractClientCertificateEvidence(
                event,
                this.options.certificateSource ?? 'disabled',
            );
        } catch {
            refuse('the client certificate header is malformed');

            return;
        }

        if (!evidence) {
            refuse('no client certificate was presented');

            return;
        }

        const parameters = readForwardAuthParameters(event);

        if (!parameters) {
            refuse('the query parameters are invalid');

            return;
        }

        const realmId = await ctx.realmRepository.resolveId(parameters.realm ?? REALM_MASTER_NAME);

        if (!realmId) {
            refuse('the realm is unknown');

            return;
        }

        const clientId = await ctx.certificateValidator.resolveClientId(realmId, evidence);

        if (!clientId) {
            refuse('the certificate proves no client of the realm');

            return;
        }

        const identity = await this.identityResolver.resolveById(IdentityType.CLIENT, clientId);

        if (
            !isTokenSubjectActive(identity, { sub: clientId, realm_id: realmId }) ||
            identity.type !== IdentityType.CLIENT ||
            identity.data.authMethod !== ClientAuthMethod.TLS
        ) {
            refuse(`the client ${clientId} is inactive or does not authenticate by certificate`);

            return;
        }

        setRequestScopes(event, [ScopeName.GLOBAL]);
        setRequestIdentity(event, identity);
        setRequestForwardAuthClient(event, identity.data);
    }

    /**
     * The request's own subject holds what its token carries; any other
     * subject (a check made on another's behalf) and any request without a
     * token resolve as themselves. Each answer is resolved once per request,
     * since every permission evaluation of the request reads it.
     */
    protected createGrantsResolver(event: IAppEvent): RequestGrantsResolver {
        let tokenGrants : Promise<PermissionPolicyBinding[]> | undefined;
        const identityGrants = new Map<string, Promise<PermissionPolicyBinding[]>>();

        return (identity) => {
            const token = useRequestTokenPayload(event);

            if (token && token.sub === identity.id && token.sub_kind === identity.type) {
                tokenGrants = tokenGrants || this.identityPermissionProvider.getForToken(token);

                return tokenGrants;
            }

            const key = `${identity.type}:${identity.id}`;
            let grants = identityGrants.get(key);

            if (!grants) {
                grants = this.identityPermissionProvider.getFor(identity);
                identityGrants.set(key, grants);
            }

            return grants;
        };
    }

    /**
     * The console session cookie (plan 088): an opaque credential naming an
     * `auth_sessions` row, presented instead of a bearer token by a console
     * served from the API's own origin.
     *
     * It NEVER throws and never rejects a request. Anything missing, stale or
     * refused simply leaves the request anonymous, which the route's own
     * `ForceLoggedIn` guard then answers — the same outcome as sending no
     * credential at all. A cookie is ambient, so a request that merely carries
     * a bad one is not necessarily a request that meant to use it.
     */
    protected async runCookieSession(event: IAppEvent): Promise<void> {
        try {
            const { baseURL } = this.options;

            if (!baseURL) {
                // The origin gate cannot be evaluated without publicUrl, so
                // the cookie is not honoured at all.
                return;
            }

            const secret = useRequestCookie(event, buildSessionCookieName(baseURL));

            // An ambient cookie must never reach the OAuth2 issuance surface,
            // or one script execution on this origin turns it back into a
            // portable token pair.
            if (
                typeof secret !== 'string' ||
                secret.length === 0 ||
                isOAuth2IssuancePath(event.path) ||
                !isSameOriginRequest(event, baseURL, { logger: this.logger })
            ) {
                return;
            }

            const session = await this.sessionRepository.findOneBySecret(secret);

            // The consoles are user surfaces. A client-subject session would
            // otherwise authenticate here and then produce a sign-in loop in a
            // console that can only render a user.
            if (!session || session.subKind !== IdentityType.USER) {
                return;
            }

            try {
                // Same expiry contract as the bearer path (it also drops the
                // expired row), minus the rejection.
                await this.sessionManager.verify(session);
            } catch {
                return;
            }

            const identity = await this.identityResolver.resolveById(
                IdentityType.USER,
                session.sub,
            );

            if (!isTokenSubjectActive(identity, { sub: session.sub, realm_id: session.realmId })) {
                return;
            }

            setRequestIdentity(event, identity);
            // Named explicitly: createRequestEventContextMiddleware reads it
            // for audit attribution, so omitting it would regress plan 093's
            // session attribution to null on every cookie-mode write.
            setRequestSessionId(event, session.id);
            // The console's granted scope set is a constant — the cookie
            // belongs to a console session, and the console client is
            // provisioned with exactly these (SYSTEM_CLIENT_SCOPE_NAMES).
            setRequestScopes(event, [...SYSTEM_CLIENT_SCOPE_NAMES]);

            await this.refreshCookieSession(event, session, secret);
        } catch {
            // Defense in depth around everything above: an anonymous request
            // is always a valid outcome here, an error page never is.
        }
    }

    /**
     * Slide the session's expiry, throttled.
     *
     * Cookie mode has no refresh grant, so without this an active console user
     * would be signed out once the session reached its lifetime, mid-task
     * (plan 088: a credential change must not become a session-policy change
     * by omission).
     */
    protected async refreshCookieSession(
        event: IAppEvent,
        session: Session,
        secret: string,
    ): Promise<void> {
        const refreshedAt = session.refreshedAt || session.createdAt;

        if (refreshedAt) {
            const threshold = new Date(refreshedAt).getTime() + SESSION_REFRESH_THROTTLE;

            if (threshold > Date.now()) {
                return;
            }
        }

        // Re-read first: the sign-out drops both the row and its cache entry,
        // so a miss here means the session is gone and there is nothing to
        // slide (the write itself would refuse a gone row as well).
        const current = await this.sessionManager.findOneById(session.id);

        if (!current) {
            return;
        }

        const refreshed = await this.sessionManager.refresh(current);

        // Re-arm the cookie, or the slide is invisible to the browser. A
        // cookie's `Max-Age` is fixed by the response that set it, so leaving
        // it at the value the callback computed would have the browser discard
        // the credential at login + one lifetime no matter how recently the
        // session was used — the hard cap the sliding decision rejected, with
        // the server-side slide happening and never being observable.
        const ttl = new Date(refreshed.expiresAt).getTime() - Date.now();

        if (ttl > 0 && this.options.baseURL) {
            setSessionCookie(event, this.options.baseURL, secret, ttl);
        }
    }

    /**
     * @throws JWTError
     */
    protected async verifyBearerAuthorizationHeader(
        event: IAppEvent,
        header: BearerAuthorizationHeader,
    ) {
        const payload = await this.oauth2TokenVerifier.verify(header.token);

        await this.verifyCertificateBinding(event, payload);

        if (payload.kind === OAuth2TokenKind.MFA) {
            await this.verifyMfaLoginTicket(event, payload);

            return;
        }

        if (payload.kind !== OAuth2TokenKind.ACCESS) {
            throw JWTError.payloadPropertyInvalid('kind');
        }

        if (!payload.realm_id) {
            throw JWTError.payloadPropertyInvalid('realm_id');
        }

        setRequestToken(event, header.token);

        if (payload.scope) {
            setRequestScopes(event, deserializeOAuth2Scope(payload.scope));
        }

        // -------------------------------------------------------

        if (!payload.session_id) {
            throw JWTError.payloadPropertyInvalid('session_id');
        }

        const session = await this.sessionManager.findOneById(payload.session_id);

        if (!session) {
            throw JWTError.expired();
        }

        try {
            await this.sessionManager.verify(session);
        } catch {
            throw JWTError.expired();
        }

        // the session must belong to the subject and realm the token names.
        if (!isTokenSession(session, payload)) {
            throw JWTError.expired();
        }

        await this.sessionManager.ping(session);

        setRequestSessionId(event, payload.session_id);

        // -------------------------------------------------------

        if (!payload.sub_kind) {
            throw JWTError.payloadPropertyInvalid('sub_kind');
        }

        if (!payload.sub) {
            throw JWTError.payloadPropertyInvalid('sub');
        }

        const identity = await this.identityResolver.resolveById(
            payload.sub_kind,
            payload.sub,
        );

        if (!identity) {
            return;
        }

        // A deactivated subject, or one of another realm than the token
        // names, is refused like a gone session.
        if (!isTokenSubjectActive(identity, payload)) {
            throw JWTError.expired();
        }

        setRequestIdentity(event, identity);
        setRequestTokenPayload(event, payload);
    }

    protected async verifyCertificateBinding(event: IAppEvent, payload: OAuth2TokenPayload): Promise<void> {
        if (!payload.cnf) {
            return;
        }

        const expectedThumbprint = payload.cnf['x5t#S256'];

        if (typeof expectedThumbprint !== 'string' || expectedThumbprint.length === 0) {
            throw JWTError.invalid();
        }

        try {
            const evidence = await extractClientCertificateEvidence(
                event,
                this.options.certificateSource ?? 'disabled',
            );

            if (!evidence || evidence.thumbprint !== expectedThumbprint) {
                throw JWTError.invalid();
            }

            assertClientCertificateEvidenceValidForBinding(evidence);
        } catch {
            throw JWTError.invalid();
        }
    }

    /**
     * An "MFA-pending" login ticket (issue #3242). Verified like an access
     * token (session existence + subject match), but
     * stashed on a DEDICATED request slot — the main identity / scope /
     * session slots stay empty, so every identity-gated route rejects a
     * ticket bearer (default-deny); only the challenge routes opt in via
     * useRequestMfaLoginTicket.
     *
     * @throws JWTError
     */
    protected async verifyMfaLoginTicket(
        event: IAppEvent,
        payload: OAuth2TokenPayload,
    ) {
        if (payload.sub_kind !== OAuth2SubKind.USER) {
            throw JWTError.payloadPropertyInvalid('sub_kind');
        }

        if (!payload.sub) {
            throw JWTError.payloadPropertyInvalid('sub');
        }

        if (!payload.realm_id) {
            throw JWTError.payloadPropertyInvalid('realm_id');
        }

        if (!payload.session_id) {
            throw JWTError.payloadPropertyInvalid('session_id');
        }

        const session = await this.sessionManager.findOneById(payload.session_id);

        if (!session) {
            throw JWTError.expired();
        }

        try {
            await this.sessionManager.verify(session);
        } catch {
            throw JWTError.expired();
        }

        // defense in depth — the pending session must still belong to the
        // ticket subject and realm.
        if (!isTokenSession(session, payload)) {
            throw JWTError.expired();
        }

        await this.sessionManager.ping(session);

        const identity = await this.identityResolver.resolveById(
            payload.sub_kind,
            payload.sub,
        );

        if (!isTokenSubjectActive(identity, payload)) {
            throw JWTError.expired();
        }

        setRequestMfaLoginTicket(event, {
            identity: new RequestIdentity(identity),
            payload,
        });
    }

    protected async verifyBasicAuthorizationHeader(
        event: IAppEvent,
        header: BasicAuthorizationHeader,
    ) {
        if (this.options.clientAuthBasic) {
            const authenticator = await this.authenticateBasic(event, this.clientAuthenticator, header);

            if (authenticator.success) {
                setRequestScopes(event, [ScopeName.GLOBAL]);
                setRequestIdentity(event, {
                    type: IdentityType.CLIENT,
                    data: authenticator.data,
                });
            }
        }

        if (!this.options.userAuthBasic) {
            return;
        }

        const authenticated = await this.authenticateBasic(event, this.userAuthenticator, header);

        if (
            !authenticated.success ||
            await this.userAuthenticatorRepository?.hasConfirmedByUser(authenticated.data.id)
        ) {
            return;
        }

        setRequestScopes(event, [ScopeName.GLOBAL]);
        setRequestIdentity(event, {
            type: IdentityType.USER,
            data: authenticated.data,
        });
    }

    /**
     * A Basic NAME is looked up in the route realm first and in the master
     * realm second, or in the master realm alone on a route without one
     * (issue #3687), never in an arbitrary realm. The route realm names the
     * resource, not the caller, so an operator of the master realm keeps
     * managing other realms by name. An id resolves globally, and a
     * uuid-shaped name falls back to the name lookup, so it takes the same
     * retry. The realm resolver is mounted ahead of this middleware for that
     * reason.
     */
    protected async authenticateBasic<T extends Client | User>(
        event: IAppEvent,
        authenticator: ICredentialsAuthenticator<T>,
        header: BasicAuthorizationHeader,
    ): Promise<Result<T>> {
        const realmId = getRequestRealmId(event);

        if (!realmId) {
            return authenticator.safeAuthenticate(header.username, header.password, REALM_MASTER_NAME);
        }

        const result = await authenticator.safeAuthenticate(header.username, header.password, realmId);

        if (result.success) {
            return result;
        }

        return authenticator.safeAuthenticate(header.username, header.password, REALM_MASTER_NAME);
    }
}
