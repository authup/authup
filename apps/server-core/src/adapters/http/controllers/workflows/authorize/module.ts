/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    DContext,
    DController,
    DGet,
    DPost,
} from '@routup/decorators';
import { URL } from 'node:url';

import type { IAppEvent } from 'routup';
import { assertRequestContentType, sendRedirect } from 'routup';
import { isUUID } from '@authup/kit';
import { useRequestQuery } from '@routup/basic/query';
import type {
    OAuth2AuthorizationCodeRequest,
    Realm,
    Scope,
} from '@authup/core-kit';
import type {
    AuthorizeInfo,
    AuthorizeInfoError,
    ClientSummary,
    RealmSummary,
    StatusResponseFeatures,
} from '@authup/core-http-kit';
import {
    OAuth2AccessDeniedError,
    OAuth2ErrorCode,
    OAuth2LoginRequiredError,
    OAuth2RequestError,
    isOAuth2AccessDeniedError,
} from '@authup/specs';
import { HTTPOAuth2Authorizer } from '../../../adapters/index.ts';
import { redirectToAuthConsole } from '../auth-console.ts';
import { readFromLocations, useRequestIdentity } from '../../../request/index.ts';
import type { IOAuth2AuthorizationCodeRequestVerifier } from '../../../../../core/index.ts';
import { OAuth2AuthorizationCodeRequestValidator, resolveRealmFeature } from '../../../../../core/index.ts';
import type { AuthorizeControllerContext, AuthorizeControllerOptions } from './types.ts';
import { UnauthorizedError } from '@authup/errors';
import { sanitizeError } from '../../../../../utils/index.ts';

@DController('/authorize')
export class AuthorizeController {
    // todo: maybe /realms/<realm>/protocol/openid-connect/authorize
    // todo: maybe /realms/<realm>/[...]/authorize

    protected options: AuthorizeControllerOptions;

    protected codeRequestVerifier : IOAuth2AuthorizationCodeRequestVerifier;

    protected codeRequestValidator : OAuth2AuthorizationCodeRequestValidator;

    protected authorizer: HTTPOAuth2Authorizer;

    // ---------------------------------------------------------

    protected realmRepository: AuthorizeControllerContext['realmRepository'];

    constructor(ctx: AuthorizeControllerContext) {
        this.options = ctx.options;
        this.realmRepository = ctx.realmRepository;

        this.codeRequestVerifier = ctx.codeRequestVerifier;

        this.codeRequestValidator = new OAuth2AuthorizationCodeRequestValidator();

        this.authorizer = new HTTPOAuth2Authorizer({
            codeRequestVerifier: this.codeRequestVerifier,
            codeIssuer: ctx.codeIssuer,
            sessionManager: ctx.sessionManager,
            eventService: ctx.eventService,
            metrics: ctx.metrics,
            promptLoginMaxAge: ctx.options.promptLoginMaxAge,
            mfaFreshnessMaxAge: ctx.options.mfaFreshnessMaxAge,
            mfaChallengeProvider: ctx.mfaChallengeProvider,
            accessPolicyEvaluator: ctx.accessPolicyEvaluator,
            consentService: ctx.consentService,
            logger: ctx.logger,
        });
    }

    // ---------------------------------------------------------

    /**
     * A JSON body is the hosted page confirming the request. A form body is an
     * application sending the browser here by POST (OpenID Connect Core
     * 3.1.2.1), whatever session the browser holds, so it only renders the page.
     */
    @DPost('', [])
    async confirm(@DContext() event: IAppEvent): Promise<{ url: string } | Response> {
        const mediaType = assertRequestContentType(event, [
            'application/json',
            'application/x-www-form-urlencoded',
        ]);

        if (mediaType !== 'application/json') {
            return this.forward(event);
        }

        const identity = useRequestIdentity(event);

        if (!identity || identity.type !== 'user') {
            throw new UnauthorizedError();
        }

        const refusal = this.findUnsupportedParameter(await readFromLocations(event, ['body', 'query']));

        if (refusal) {
            throw refusal;
        }

        try {
            const result = await this.authorizer.authorizeWithRequest(event);

            const url = new URL(result.redirectUri);

            if (result.state) {
                url.searchParams.set('state', result.state);
            }

            if (result.authorizationCode) {
                url.searchParams.set('code', result.authorizationCode);
            }

            return { url: url.href };
        } catch (e) {
            // Access-policy denial (plan 052): with a pattern-verified
            // redirect_uri the denial is answered as an error redirect
            // (RFC 6749 §4.1.2.1) — the kit navigates the returned url like
            // any success. Unverified → rethrow → 400 body → interactive
            // denial card.
            if (isOAuth2AccessDeniedError(e) && e.redirectUri) {
                const url = new URL(e.redirectUri);

                url.searchParams.set('error', OAuth2ErrorCode.ACCESS_DENIED);

                if (e.state) {
                    url.searchParams.set('state', e.state);
                }

                return { url: url.href };
            }

            throw e;
        }
    }

    /**
     * The page's render input as JSON, for a renderer that is not this
     * process (plan 101 D2). Anonymous like the page GET, and answering
     * the same query: a refused request is a 200 carrying the refusal,
     * never an error status, so the caller renders what the page renders.
     */
    @DGet('/info', [])
    async info(@DContext() event: IAppEvent): Promise<AuthorizeInfo> {
        // The page inherits this from applyUIPageHeaders. A login context
        // is per-request and must never be served from a cache.
        event.response.headers.set('cache-control', 'no-store');

        return this.buildAuthorizeInfo(event);
    }

    /**
     * The page renders in the auth console service, which reads its
     * whole input back from `/info` above. server-core keeps the
     * protocol: this GET is a stateless hop, and the POST that issues
     * the code stays here.
     */
    @DGet('', [])
    async serve(@DContext() event: IAppEvent): Promise<Response> {
        return this.forward(event);
    }

    protected async forward(event: IAppEvent): Promise<Response> {
        const input = await readFromLocations(event, ['body', 'query']);
        const refusal = this.findUnsupportedParameter(input);

        if (refusal) {
            const redirect = await this.buildRefusalRedirect(input, refusal);

            if (redirect) {
                event.response.headers.set('cache-control', 'no-store');

                return sendRedirect(event, redirect);
            }
        }

        return redirectToAuthConsole(event, this.options.authConsoleUrl, '/authorize', input);
    }

    protected findUnsupportedParameter(input: Record<string, any>): OAuth2RequestError | undefined {
        if (input.request) {
            return OAuth2RequestError.requestObjectNotSupported();
        }

        if (input.request_uri) {
            return OAuth2RequestError.requestURINotSupported();
        }

        return undefined;
    }

    /**
     * The refusal goes back to the application only when the rest of the
     * request proves the client and its redirect_uri; otherwise the page shows it.
     */
    protected async buildRefusalRedirect(
        input: Record<string, any>,
        error: OAuth2RequestError,
    ): Promise<string | undefined> {
        try {
            const { data, redirectUriVerified } = await this.codeRequestVerifier.verify(
                await this.codeRequestValidator.run(input),
            );

            if (!redirectUriVerified || !data.redirect_uri) {
                return undefined;
            }

            const url = new URL(data.redirect_uri);

            url.searchParams.set('error', error.code);

            if (data.state) {
                url.searchParams.set('state', data.state);
            }

            return url.href;
        } catch {
            return undefined;
        }
    }

    // ---------------------------------------------------------

    protected async buildAuthorizeInfo(event: IAppEvent): Promise<AuthorizeInfo> {
        let codeRequest : OAuth2AuthorizationCodeRequest | undefined;

        let client : ClientSummary | undefined;
        let scopes : Scope[] | undefined;

        // Target realm summary (the client's realm) — the UI names it in the
        // realm-mismatch notice. codeRequest.realm_id is only the id.
        let realm : RealmSummary | undefined;

        // Whether the request redirect_uri matched a registered client pattern —
        // the UI must not offer an automatic "return to application" redirect to
        // an unverified (pattern-less-client) redirect_uri.
        let redirectUriVerified = false;

        // A plain object, not an Error: it is spread onto the wire, where
        // only data survives.
        let error : AuthorizeInfoError | undefined;

        try {
            const merged = await readFromLocations(event, ['body', 'query']);
            // first: such a request may carry nothing else the validator accepts
            const refusal = this.findUnsupportedParameter(merged);

            if (refusal) {
                throw refusal;
            }

            const data = await this.codeRequestValidator.run(merged);

            const result = await this.codeRequestVerifier.verify(data);

            // Trim the client to a deliberate DTO before it reaches the
            // anonymous SSR hydration payload — never disclose redirect_uri
            // patterns (the trusted-origin set), grant_types, the home URL,
            // the back-channel logout endpoint, auth methods, or the secret
            // storage flags to an unauthenticated visitor. (ClientEntity.secret
            // is additionally
            // select:false, so the secret is never loaded — but the DTO must not
            // rely on that alone: a future entity/query change could unset it.)
            client = {
                id: result.client.id,
                name: result.client.name,
                displayName: result.client.displayName,
                builtIn: result.client.builtIn,
                createdAt: result.client.createdAt,
            };
            scopes = result.scopes;
            redirectUriVerified = result.redirectUriVerified;

            if (result.client.realm) {
                realm = {
                    id: result.client.realm.id,
                    name: result.client.realm.name,
                    displayName: result.client.realm.displayName,
                };
            }

            codeRequest = result.data;
        } catch (e) {
            const normalized = sanitizeError(e);

            error = {
                ...normalized,
                message: normalized.message,
            };
        }

        // A recognized `error` query param (the federated-IdP callback
        // redirects back here with one when it refuses a completion) is
        // mapped onto the hydration payload's error. The set stays closed and
        // the text is server-side and neutral, never attacker-controlled;
        // any other value is ignored.
        if (!error) {
            const query = useRequestQuery(event);
            let mapped : Error | undefined;

            if (query.error === OAuth2ErrorCode.ACCESS_DENIED) {
                mapped = OAuth2AccessDeniedError.forClient();
            } else if (query.error === OAuth2ErrorCode.LOGIN_REQUIRED) {
                mapped = OAuth2LoginRequiredError.providerUnavailable();
            }

            if (mapped) {
                const normalized = sanitizeError(mapped);

                error = {
                    ...normalized,
                    message: normalized.message,
                };
            }
        }

        // Path + query of the original request — the SSR page uses it as
        // the same-origin `redirect` parameter on register / password links
        // so those pages can lead back into this authorize request.
        // A federated callback sends the browser back here to complete the
        // login it established (plan 094). Only the provider is named: the
        // pending login itself rides a cookie, so nothing here is a secret.
        // It is interpolated into the completion request path by the page, so
        // it is accepted as an id and nothing else, and dropped from
        // `requestPath` so the register / password links do not carry it.
        const query = useRequestQuery(event);
        const federatedLogin = typeof query.provider === 'string' && isUUID(query.provider) ?
            { providerId: query.provider } :
            undefined;

        const requestURL = new URL(event.request.url);

        requestURL.searchParams.delete('provider');
        // Anchored on the page, never on the route that was called:
        // `GET /authorize/info` answers the context of the same authorize
        // request, and the value is rendered as a link back to the page.
        requestURL.pathname = '/authorize';

        return {
            codeRequest,
            error,
            client,
            scopes,
            realm,
            redirectUriVerified,
            federatedLogin,
            features: await this.resolveFeatures(realm),
            requestPath: `${requestURL.pathname}${requestURL.search}`,
        };
    }

    /**
     * The deployment flags, narrowed by the target realm's settings (#4002).
     */
    protected async resolveFeatures(realm: RealmSummary | undefined) : Promise<StatusResponseFeatures> {
        const { features } = this.options;

        if (!realm || !this.realmRepository) {
            return features;
        }

        const settings = { id: realm.id } as Realm;

        await this.realmRepository.loadSettings([settings]);

        return {
            ...features,
            registration: resolveRealmFeature(settings, 'registrationEnabled', features.registration),
            passwordRecovery: resolveRealmFeature(settings, 'passwordRecoveryEnabled', features.passwordRecovery),
            emailVerification: resolveRealmFeature(settings, 'emailVerificationEnabled', features.emailVerification),
        };
    }
}
