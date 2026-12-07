/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isSafeRedirectURLScheme } from '@authup/kit';
import type { User } from '@authup/core-kit';
import {
    EntityType,
    EventName,
    EventRefType,
    EventScope,
    IdentityType,
    ScopeName,
    SessionAuthMethod,
} from '@authup/core-kit';
import { BadRequestError, InternalError } from '@authup/errors';
import type { Logger } from '@authup/server-kit';
import type { OAuth2TokenGrantResponse, OAuth2TokenPayload } from '@authup/specs';
import {
    OAuth2ErrorCode,
    OAuth2RequestError,
    OAuth2SubKind,
    isOAuth2Error,
} from '@authup/specs';
import { describeError } from '../../../utils/index.ts';
import type { IEventService, IRealmRepository } from '../../entities/index.ts';
import type { IAuthFlowMetrics } from '../../metrics/index.ts';
import type { ISessionManager } from '../../authentication/index.ts';
// Deep imports, never the `core/identity` barrel: it reaches back into
// this module through the core barrel, and the cycle would TDZ-crash.
import type { IIdentityProviderAccountManager } from '../../identity/provider/account/types.ts';
import { isIdentityProviderEnrollmentDeniedError } from '../../identity/provider/account/enrollment-error.ts';
import { createIdentityProviderOAuth2Authenticator } from '../../identity/provider/authentication/factory.ts';
import { isIdentityProviderAssuranceError } from '../../identity/provider/authentication/protocols/oauth2/assurance.ts';
import { toIdentityPolicyData } from '../../identity/permission/identity-policy-data.ts';
import type { IOAuth2AccessPolicyEvaluator } from '../access-policy/index.ts';
import type {
    IOAuth2AuthorizationCodeRequestVerifier,
    OAuth2AuthorizationCodeRequestVerificationResult,
} from '../authorization/index.ts';
import { deriveAmrAcr } from '../authorization/helpers.ts';
import { buildOAuth2BearerTokenResponse } from '../response/index.ts';
import type { IOAuth2TokenIssuer } from '../token/index.ts';
import { isRealmReachable } from '../../entities/realm/helpers.ts';
import { OAUTH2_FEDERATED_LOGIN_TTL } from './constants.ts';
import type {
    IOAuth2FederatedLoginService,
    IOAuth2FederatedLoginStore,
    OAuth2FederatedLoginAuthenticatorFactory,
    OAuth2FederatedLoginCompleteHandoffInput,
    OAuth2FederatedLoginCompleteInput,
    OAuth2FederatedLoginCompleteResult,
    OAuth2FederatedLoginServiceContext,
    OAuth2FederatedLoginServiceOptions,
} from './types.ts';
import { OAuth2FederatedLoginRefusal } from './types.ts';

export class OAuth2FederatedLoginService implements IOAuth2FederatedLoginService {
    protected options : OAuth2FederatedLoginServiceOptions;

    protected accountManager : IIdentityProviderAccountManager;

    protected realmRepository : IRealmRepository;

    protected codeRequestVerifier : IOAuth2AuthorizationCodeRequestVerifier;

    protected sessionManager : ISessionManager;

    protected pendingLoginStore : IOAuth2FederatedLoginStore;

    protected accessTokenIssuer : IOAuth2TokenIssuer;

    protected refreshTokenIssuer : IOAuth2TokenIssuer;

    protected accessPolicyEvaluator? : IOAuth2AccessPolicyEvaluator;

    protected eventService? : IEventService;

    protected metrics? : IAuthFlowMetrics;

    protected logger? : Logger;

    protected authenticatorFactory : OAuth2FederatedLoginAuthenticatorFactory;

    constructor(ctx: OAuth2FederatedLoginServiceContext) {
        this.options = ctx.options;
        this.accountManager = ctx.accountManager;
        this.realmRepository = ctx.realmRepository;
        this.codeRequestVerifier = ctx.codeRequestVerifier;
        this.sessionManager = ctx.sessionManager;
        this.pendingLoginStore = ctx.pendingLoginStore;
        this.accessTokenIssuer = ctx.accessTokenIssuer;
        this.refreshTokenIssuer = ctx.refreshTokenIssuer;
        this.accessPolicyEvaluator = ctx.accessPolicyEvaluator;
        this.eventService = ctx.eventService;
        this.metrics = ctx.metrics;
        this.logger = ctx.logger;
        this.authenticatorFactory = ctx.authenticatorFactory ??
            ((provider, options) => createIdentityProviderOAuth2Authenticator({
                accountManager: this.accountManager,
                provider,
                logger: options.logger,
                options: {
                    baseURL: options.baseURL,
                    clientId: options.clientId,
                },
            }));
    }

    async complete(input: OAuth2FederatedLoginCompleteInput): Promise<OAuth2FederatedLoginCompleteResult> {
        const {
            code,
            codeRequest,
            provider,
        } = input;

        // Null for a login the device verification page started: there is no
        // client there, and the device flow's own lookup and approval run the
        // client-dependent gates (#3589).
        let verified : OAuth2AuthorizationCodeRequestVerificationResult | null = null;

        if (codeRequest) {
            // Re-verify the request BEFORE the provider's single-use code is
            // spent. It re-resolves the client (active, grant allowlist,
            // scopes) and re-matches the redirect_uri against the client's
            // registered patterns, so a client deactivated (or a pattern
            // removed) while the person was away at the provider cannot
            // still receive a code, and a refused completion provisions no
            // user.
            //
            // Only a refusal is reported as one; a server failure keeps
            // throwing.
            try {
                verified = await this.codeRequestVerifier.verify(codeRequest);
            } catch (e) {
                if (!isOAuth2Error(e)) {
                    throw e;
                }

                return {
                    kind: 'refused',
                    refusal: OAuth2FederatedLoginRefusal.CODE_REQUEST,
                };
            }

            // The provider and the client must share a realm, the
            // completion-side half of the plan-041 binding. It rests on the
            // client the verification just resolved rather than the
            // `realm_id` carried on the state blob: that value is only there
            // because `authorize-out` stores the VERIFIED request, so a guard
            // reading it would disappear silently for any state that reached
            // here without the stamp. A realm-less (global) provider matches
            // every client by design.
            if (!isRealmReachable(provider.realmId, verified.client.realmId)) {
                throw OAuth2RequestError.malformed('The provider and client realm do not match.');
            }

            // A stored code request always carries a redirect_uri (that mount
            // is required in OAuth2AuthorizationCodeRequestValidator, unlike
            // `state`), so a verified request is a verified redirect target.
            // The guard keeps the redirect decision resting on the match
            // itself, which is the only thing here that knows the uri was
            // ever matched.
            const redirectUri = verified.data.redirect_uri;

            if (!redirectUri || !verified.redirectUriVerified) {
                throw OAuth2RequestError.malformed('The redirect_uri was not verified.');
            }

            // A non-http(s) target is navigated from the interstitial page,
            // which `location.assign`s it and renders it as an href, so a
            // script-capable scheme would execute on the IdP origin. The
            // client validator and the code-request verifier both refuse such
            // a scheme; this fails closed should either gap, and it runs
            // before the provider's single-use code is spent, a user
            // provisioned or a code minted.
            if (!isSafeRedirectURLScheme(redirectUri)) {
                throw new InternalError('The redirect_uri scheme is not allowed.');
            }
        }

        // The provider must still be enabled, the rule the link path already
        // applies. Disabling a provider has to stop logins in flight too,
        // otherwise it only stops new ones. Checked before the exchange, so
        // the refusal contacts the provider not at all.
        if (!provider.enabled) {
            return {
                kind: 'refused',
                refusal: OAuth2FederatedLoginRefusal.PROVIDER_DISABLED,
                error: OAuth2ErrorCode.LOGIN_REQUIRED,
            };
        }

        const authenticator = this.authenticatorFactory(provider, {
            baseURL: this.options.baseURL,
            clientId: verified?.data.client_id,
            logger: this.logger,
        });

        let user : User;

        try {
            user = await authenticator.authenticate({ code });
        } catch (e) {
            // The provider's enrollment gate refused a first login for an
            // unknown subject (#3675). The gate runs before the user row is
            // written, so no user is provisioned and no account linked. The
            // row carries no actor: there is no user to name, and the external
            // subject is not an authup identity.
            if (isIdentityProviderEnrollmentDeniedError(e)) {
                this.logger?.warn(describeError(
                    e,
                    `The identity provider (${provider.id}) login was refused.`,
                ));

                await this.eventService?.record({
                    scope: EventScope.OAUTH2,
                    name: EventName.LOGIN_FAILED,
                    references: [{ refType: EntityType.IDENTITY_PROVIDER, refId: provider.id }],
                    actorType: null,
                    actorId: null,
                    actorName: null,
                    realmId: provider.realmId ?? null,
                    requestIpAddress: input.request?.ipAddress ?? null,
                    requestUserAgent: input.request?.userAgent ?? null,
                    data: { reason: 'enrollment', providerId: provider.id },
                });

                return {
                    kind: 'refused',
                    refusal: OAuth2FederatedLoginRefusal.ENROLLMENT_DENIED,
                    error: OAuth2ErrorCode.ACCESS_DENIED,
                };
            }

            // The upstream did not meet the provider's assurance allow-list
            // (issue #3477). No user is provisioned and no account linked
            // because the gate throws inside `resolveIdentity`, before the
            // account manager runs - not because of where this catch sits.
            // The reason only goes to the log: the marker
            // set the hosted page maps is deliberately closed, so `access_denied`
            // is what the browser sees.
            if (!isIdentityProviderAssuranceError(e)) {
                throw e;
            }

            this.logger?.warn(describeError(
                e,
                `The identity provider (${provider.id}) login was refused.`,
            ));

            return {
                kind: 'refused',
                refusal: OAuth2FederatedLoginRefusal.ASSURANCE_INSUFFICIENT,
                error: OAuth2ErrorCode.ACCESS_DENIED,
            };
        }

        // The local login path refuses an inactive user (EntityInactiveError),
        // and a federated login must not be the way around that. Only
        // reachable for an already-linked user: a first login provisions an
        // active one.
        if (!user.active) {
            return {
                kind: 'refused',
                refusal: OAuth2FederatedLoginRefusal.USER_INACTIVE,
                error: OAuth2ErrorCode.ACCESS_DENIED,
            };
        }

        // Application access policy (plan 052), federated leg. A policy id
        // with no wired evaluator denies (fail closed). Without a code
        // request there is no client and so no policy to evaluate: a device
        // client's policy stops the approval and the /token redemption.
        if (verified?.client.accessPolicyId) {
            const realm = await this.realmRepository.resolve(provider.realmId, true);
            let allowed = false;

            const subject = toIdentityPolicyData({
                type: IdentityType.USER,
                data: {
                    ...user,
                    realm,
                },
            });

            if (subject && this.accessPolicyEvaluator) {
                allowed = await this.accessPolicyEvaluator.evaluate(
                    verified.client.accessPolicyId,
                    subject,
                    { realmId: verified.client.realmId ?? null },
                );
            }

            if (!allowed) {
                // The policy is evaluated before any session exists, so the
                // row names none (#3575).
                await this.eventService?.record({
                    scope: EventScope.OAUTH2,
                    name: EventName.AUTHORIZE_FAILED,
                    refType: EventRefType.CLIENT,
                    refId: verified.client.id,
                    references: [{ refType: EntityType.IDENTITY_PROVIDER, refId: provider.id }],
                    clientId: verified.client.id,
                    sessionId: null,
                    actorType: IdentityType.USER,
                    actorId: user.id,
                    actorName: user.name,
                    realmId: verified.client.realmId ?? null,
                    requestIpAddress: input.request?.ipAddress ?? null,
                    requestUserAgent: input.request?.userAgent ?? null,
                    data: { reason: 'accessPolicy', providerId: provider.id },
                });
                this.metrics?.recordAuthorize('denied');

                return {
                    kind: 'refused',
                    refusal: OAuth2FederatedLoginRefusal.ACCESS_DENIED,
                    error: OAuth2ErrorCode.ACCESS_DENIED,
                };
            }
        }

        // The callback establishes the session and stops there. The RP's
        // code is issued at the end of the hosted authorize ladder, so a
        // federated login passes the same gates a password login does: the
        // second factor, inline enrollment, prompt/max_age freshness,
        // acr_values step-up and consent (plan 094).
        //
        // Its lifetime is the pending login's: an abandoned one self-expires and
        // is swept with the regular session sweep, and redemption extends it
        // to the regular one.
        const session = await this.sessionManager.create({
            userAgent: input.request?.userAgent ?? undefined,
            ipAddress: input.request?.ipAddress ?? undefined,
            realmId: user.realmId,
            // no `clientId`: a USER-subject session, and the column is the
            // client-SUBJECT foreign key. The application lands on the
            // token rows at the /token exchange.
            sub: user.id,
            subKind: IdentityType.USER,
            mfaAt: null,
            authMethod: SessionAuthMethod.EXTERNAL,
            expiresAt: new Date(Date.now() + OAUTH2_FEDERATED_LOGIN_TTL).toISOString(),
        });

        const pendingLoginId = await this.pendingLoginStore.save({
            sessionId: session.id,
            providerId: provider.id,
            userName: user.name,
        });

        return {
            kind: 'issued',
            pendingLoginId,
        };
    }

    async completeHandoff(input: OAuth2FederatedLoginCompleteHandoffInput): Promise<OAuth2TokenGrantResponse> {
        // One message for every refusal: the caller is anonymous, so an
        // unknown pending login, an expired one and a foreign one must not
        // be distinguishable.
        const refuse = () => new BadRequestError('The login request is unknown or expired.');

        const pending = await this.pendingLoginStore.consume(input.pendingLoginId);

        if (!pending) {
            throw refuse();
        }

        // The browser binding is the cookie the callback set, which only the
        // browser that started this login carries and no other origin can
        // write. So there is nothing here to prove beyond the provider the
        // completion was addressed at.
        //
        // The callback request's address and agent are deliberately not
        // compared: both are chosen by whoever makes that request (under the
        // shipped `trustProxy: true` the address is the client-supplied
        // left-most `X-Forwarded-For` entry), and comparing them across a
        // top-level navigation and the page's own request is the shape issue
        // #3439 rejected.
        if (pending.providerId !== input.providerId) {
            throw refuse();
        }

        const existing = await this.sessionManager.findOneById(pending.sessionId);

        if (!existing) {
            throw refuse();
        }

        // The pending session carries the pending login's own deadline, and
        // the lookup is by id alone. Today the cache entry above expires with
        // it, so this only fires on clock skew between the two stores, but the
        // expiry must be enforced where it is written: `refresh` would extend
        // an abandoned login into a regular session.
        if (Date.parse(existing.expiresAt) <= Date.now()) {
            throw refuse();
        }

        const realm = await this.realmRepository.resolve(existing.realmId, true);

        // The login is complete now, so the pending session becomes a
        // regular one.
        const session = await this.sessionManager.refresh(existing);

        const payload : Partial<OAuth2TokenPayload> = {
            session_id: session.id,
            user_agent: session.userAgent,
            remote_address: session.ipAddress,
            scope: ScopeName.GLOBAL,
            sub: session.sub,
            sub_kind: OAuth2SubKind.USER,
            realm_id: session.realmId,
            realm_name: realm.name,
            ...deriveAmrAcr(session),
        };

        const [accessToken, accessTokenPayload] = await this.accessTokenIssuer.issue(payload);
        const [refreshToken, refreshTokenPayload] = await this.refreshTokenIssuer.issue(payload);

        await this.eventService?.record({
            scope: EventScope.OAUTH2,
            name: EventName.LOGIN,
            refType: EventRefType.SESSION,
            refId: session.id,
            references: [{ refType: EntityType.IDENTITY_PROVIDER, refId: pending.providerId }],
            clientId: null,
            sessionId: session.id,
            actorType: IdentityType.USER,
            actorId: session.sub,
            actorName: pending.userName ?? null,
            realmId: session.realmId,
            requestIpAddress: session.ipAddress ?? null,
            requestUserAgent: session.userAgent ?? null,
            data: { reason: 'federated', providerId: pending.providerId },
        });
        this.metrics?.recordLogin('success');

        return buildOAuth2BearerTokenResponse({
            accessToken,
            accessTokenPayload,
            refreshToken,
            refreshTokenPayload,
        });
    }
}
