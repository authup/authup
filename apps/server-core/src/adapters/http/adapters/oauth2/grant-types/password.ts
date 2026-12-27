/*
 * Copyright (c) 2025-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { User } from '@authup/core-kit';
import { isUUID } from '@authup/kit';
import {
    EntityType,
    EventName,
    EventScope,
    IdentityType,
} from '@authup/core-kit';
import { isEntityCredentialsInvalidError, isEntityInactiveError } from '@authup/errors';
import type { OAuth2TokenConfirmation, OAuth2TokenGrantResponse } from '@authup/specs';
import { OAuth2MfaRequiredError, OAuth2RequestError, OAuth2TokenGrant } from '@authup/specs';
import { readRequestBody } from '@routup/basic/body';
import type { IAppEvent } from 'routup';
import { getRequestHeader, getRequestIP } from 'routup';
import type {
    ICredentialsAuthenticator,
    IIdentityResolver,
    ILoginThrottleService,
    IOAuth2AccessPolicyEvaluator,
    IRealmRepository,
    IUserAuthenticatorService,
    OAuth2ClientAuthenticator,
} from '../../../../../core/index.ts';
import {
    PasswordGrantType,
    assertClientGrantAllowed,
    guessUserAuthenticatorKindByResponse,
} from '../../../../../core/index.ts';
import type { HTTPOAuth2PasswordGrantContext, IHTTPOAuth2Grant } from './types.ts';
import type { CertificateSource } from '../../../request/index.ts';
import {
    assertAccessPolicyBackstop,
    extractClientCredentialsFromRequest,
    extractOAuth2ClientCertificateEvidence,
    readRealmHint,
    readStringField,
} from './utils/index.ts';

export class HTTPPasswordGrant extends PasswordGrantType implements IHTTPOAuth2Grant {
    protected authenticator : ICredentialsAuthenticator<User>;

    protected clientAuthenticator : OAuth2ClientAuthenticator;

    protected realmRepository : IRealmRepository;

    protected loginThrottleService? : ILoginThrottleService;

    protected identityResolver? : IIdentityResolver;

    protected userAuthenticatorService? : IUserAuthenticatorService;

    protected accessPolicyEvaluator? : IOAuth2AccessPolicyEvaluator;

    protected certificateSource: CertificateSource;

    constructor(ctx: HTTPOAuth2PasswordGrantContext) {
        super(ctx);

        this.authenticator = ctx.authenticator;
        this.clientAuthenticator = ctx.clientAuthenticator;
        this.realmRepository = ctx.realmRepository;
        this.loginThrottleService = ctx.loginThrottleService;
        this.identityResolver = ctx.identityResolver;
        this.userAuthenticatorService = ctx.userAuthenticatorService;
        this.accessPolicyEvaluator = ctx.accessPolicyEvaluator;
        this.certificateSource = ctx.certificateSource ?? 'disabled';
    }

    async runWithRequest(event: IAppEvent): Promise<OAuth2TokenGrantResponse> {
        const body = await readRequestBody(event);

        const username = readStringField(body, 'username');
        const password = readStringField(body, 'password');

        if (!username || !password) {
            throw OAuth2RequestError.malformed('username and password must be provided.');
        }

        const { clientId, clientSecret } = await extractClientCredentialsFromRequest(event);

        const realm = await this.realmRepository.resolve(readRealmHint(body), true);
        const certificateEvidence = await extractOAuth2ClientCertificateEvidence(event, this.certificateSource);

        const client = clientId ?
            await this.clientAuthenticator.authenticate(
                clientId,
                clientSecret,
                realm.id,
                certificateEvidence,
            ) :
            undefined;

        const confirmation = client ?
            this.clientAuthenticator.resolveTokenBinding(client, certificateEvidence) :
            undefined;

        if (client) {
            assertClientGrantAllowed(client, OAuth2TokenGrant.PASSWORD);
        }

        const ipAddress = getRequestIP(event) ?? undefined;
        const userAgent = getRequestHeader(event, 'user-agent') ?? undefined;

        // canonical identifier form (layer 3) — the throttle key and the
        // loginFailed actorName must match what canonically stored rows carry.
        const identifier = username.trim().toLowerCase();

        // a user id resolves regardless of the realm hint, so the hint must
        // not split its attempts across one bucket per realm.
        const throttle = {
            identifier,
            ipAddress,
            realmId: isUUID(identifier) ? undefined : realm.id,
        };
        const reservation = await this.loginThrottleService?.assertNotThrottled(throttle);

        let user : User;

        try {
            user = await this.authenticator.authenticate(username, password, realm.id);
        } catch (e) {
            if (isEntityCredentialsInvalidError(e) || isEntityInactiveError(e)) {
                await this.eventService?.record({
                    scope: EventScope.OAUTH2,
                    name: EventName.LOGIN_FAILED,
                    references: [
                        { refType: EntityType.USER, refId: await this.resolveAttemptedUserId(username, realm.id) },
                        { refType: EntityType.CLIENT, refId: client?.id ?? null },
                    ],
                    actorType: null,
                    actorId: null,
                    actorName: identifier,
                    clientId: client?.id ?? null,
                    realmId: realm.id,
                    requestIpAddress: ipAddress ?? null,
                    requestUserAgent: userAgent ?? null,
                    requestPath: event.path,
                    requestMethod: event.method,
                    data: { errorCode: e.code },
                });
                this.metrics?.recordLogin('failure');
            }

            throw e;
        } finally {
            if (reservation) {
                await this.loginThrottleService?.release(throttle, reservation);
            }
        }

        // Ahead of the second factor, unlike at /authorize: an mfa ticket
        // completes the login without coming back here.
        if (client) {
            await assertAccessPolicyBackstop({
                client,
                grantType: OAuth2TokenGrant.PASSWORD,
                subject: {
                    type: IdentityType.USER,
                    id: user.id,
                    realmId: user.realmId,
                    realmName: user.realm?.name ?? null,
                    clientId: null,
                },
                sessionId: null,
                request: { ipAddress, userAgent },
                evaluator: this.accessPolicyEvaluator,
                eventService: this.eventService,
                metrics: this.metrics,
            });
        }

        const mfaVerifiedAt = await this.verifySecondFactor(user, body, {
            ipAddress,
            userAgent,
            clientId: client?.id ?? null,
            confirmation,
        });

        return this.runWith(
            {
                user,
                client,
                mfaVerifiedAt,
            },
            {
                confirmation,
                ipAddress,
                userAgent,
            },
        );
    }

    /**
     * The user a failed login targeted, when the identifier names one, for
     * the audit row only. Every failed attempt pays the lookup, a known
     * identifier or not, so it adds no signal about which one it was.
     */
    protected async resolveAttemptedUserId(key: string, realmId: string): Promise<string | null> {
        if (!this.identityResolver) {
            return null;
        }

        try {
            const identity = await this.identityResolver.resolve(IdentityType.USER, key, { realmKey: realmId });

            return identity && identity.type === IdentityType.USER ? identity.data.id : null;
        } catch {
            return null;
        }
    }

    /**
     * MFA gate on the direct password grant: a user holding a confirmed
     * device must send a valid `otp` form parameter (TOTP or recovery
     * code, classified by shape) — otherwise `mfa_required`. Users
     * without a device pass through (they could never enroll otherwise).
     */
    protected async verifySecondFactor(
        user: User,
        body: Record<string, any>,
        ctx: {
            ipAddress?: string,
            userAgent?: string,
            clientId: string | null,
            confirmation?: OAuth2TokenConfirmation,
        },
    ): Promise<string | undefined> {
        if (!this.userAuthenticatorService) {
            return undefined;
        }

        // requirement flags + kinds only — no webauthn material on the token path.
        const status = await this.userAuthenticatorService.challenge(user.id, { issueMaterial: false });

        if (!status.required) {
            return undefined;
        }

        const otp = readStringField(body, 'otp');

        if (!otp) {
            // carry the challengeable kinds so a client (the hosted login form)
            // can tell whether a single-POST factor (totp/recovery) is on offer
            // or the user must complete an interactive challenge (email/webauthn).
            // For the interactive kinds an "MFA-pending" ticket (issue #3242)
            // rides along: a restricted mfa_token-kind bearer accepted ONLY by
            // the challenge routes, backed by a short-lived pending session
            // (mfa_at: null) — never a usable access/refresh pair.
            const ticket = await this.issueMfaTicket(
                {
                    user,
                    clientId: ctx.clientId,
                    confirmation: ctx.confirmation,
                },
                status.kinds,
                { ipAddress: ctx.ipAddress, userAgent: ctx.userAgent },
            );

            throw new OAuth2MfaRequiredError({
                message: 'Complete a second-factor challenge to continue.',
                data: {
                    kinds: status.kinds,
                    ...(ticket ? {
                        mfa_token: ticket.token,
                        mfa_token_expires_in: ticket.expiresIn,
                    } : {}),
                },
            });
        }

        const verified = await this.userAuthenticatorService.verify(
            user.id,
            {
                kind: guessUserAuthenticatorKindByResponse(otp),
                response: otp,
            },
            {
                ipAddress: ctx.ipAddress ?? null,
                userAgent: ctx.userAgent ?? null,
                clientId: ctx.clientId,
            },
        );

        if (!verified) {
            throw new OAuth2MfaRequiredError({
                message: 'The provided second factor is not valid.',
                data: { kinds: status.kinds },
            });
        }

        return new Date().toISOString();
    }
}
