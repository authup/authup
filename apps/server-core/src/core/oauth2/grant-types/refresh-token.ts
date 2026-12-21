/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2TokenGrantResponse, OAuth2TokenPayload } from '@authup/specs';
import {
    JWTError,
    OAuth2GrantError,
    OAuth2TokenKind,
    isJWTError,
} from '@authup/specs';
import {
    EntityType,
    EventName,
    EventRefType,
    EventScope,
} from '@authup/core-kit';
import type { Logger } from '@authup/server-kit';
import type { IEventService } from '../../entities/index.ts';
import type { IAuthFlowMetrics } from '../../metrics/index.ts';
import { buildOAuth2BearerTokenResponse } from '../response/index.ts';
import { isSessionTokenRelationMissingError } from '../session-token/index.ts';
import type { ISessionTokenRepository } from '../session-token/index.ts';
import type { IOAuth2TokenIssuer, IOAuth2TokenRepository, IOAuth2TokenVerifier } from '../token/index.ts';
import { isTokenSession, isTokenSubjectActive } from '../token/subject.ts';
import type { IIdentityResolver } from '../../identity/resolver/types.ts';
import { OAuth2BaseGrant } from './base.ts';
import type { IOAuth2Grant, OAuth2GrantRunWIthOptions, OAuth2RefreshTokenGrantContext } from './types.ts';

export class OAuth2RefreshTokenGrant extends OAuth2BaseGrant<string | OAuth2TokenPayload> implements IOAuth2Grant {
    protected refreshTokenIssuer : IOAuth2TokenIssuer;

    protected tokenVerifier : IOAuth2TokenVerifier;

    protected identityResolver : IIdentityResolver;

    protected tokenRepository : IOAuth2TokenRepository;

    protected sessionTokenRepository : ISessionTokenRepository;

    protected eventService? : IEventService;

    protected metrics? : IAuthFlowMetrics;

    protected logger? : Logger;

    protected gracePeriod : number;

    constructor(ctx: OAuth2RefreshTokenGrantContext) {
        super({
            accessTokenIssuer: ctx.accessTokenIssuer,
            sessionManager: ctx.sessionManager,
        });

        this.refreshTokenIssuer = ctx.refreshTokenIssuer;
        this.tokenVerifier = ctx.tokenVerifier;
        this.identityResolver = ctx.identityResolver;
        this.tokenRepository = ctx.tokenRepository;
        this.sessionTokenRepository = ctx.sessionTokenRepository;
        this.eventService = ctx.eventService;
        this.metrics = ctx.metrics;
        this.logger = ctx.logger;
        this.gracePeriod = ctx.options?.gracePeriod ?? 0;
    }

    async runWith(
        input: string | OAuth2TokenPayload,
        options: OAuth2GrantRunWIthOptions = {},
    ) : Promise<OAuth2TokenGrantResponse> {
        let payload : OAuth2TokenPayload;

        if (typeof input === 'string') {
            // The auth_session_tokens row — not the cache blocklist — is the
            // authority for refresh-token validity, so skip the active check.
            payload = await this.tokenVerifier.verify(input, { skipActiveCheck: true });
        } else {
            payload = input;
        }

        if (!payload.jti) {
            throw JWTError.payloadPropertyInvalid('jti');
        }

        if (!payload.session_id) {
            throw JWTError.payloadPropertyInvalid('session_id');
        }

        // Explicit kind guard (defense in depth). Authup signs access tokens
        // and the MFA-pending login ticket with the same keys; only a refresh
        // token may be exchanged here. The ticket is also rejected implicitly
        // (it writes no auth_session_tokens row), but do not rely on that
        // second-order fact alone.
        if (payload.kind && payload.kind !== OAuth2TokenKind.REFRESH) {
            throw OAuth2GrantError.invalid('unexpected token kind');
        }

        // The subject must still exist, be active and belong to the token's
        // realm. Deactivation revokes the subject's sessions on the API path,
        // but a row written elsewhere (a provisioning MERGE) does not, so the
        // chain is stopped here too.
        const identity = payload.sub && payload.sub_kind ?
            await this.identityResolver.resolveById(payload.sub_kind, payload.sub) :
            null;

        if (!isTokenSubjectActive(identity, payload)) {
            throw OAuth2GrantError.invalid();
        }

        const row = await this.sessionTokenRepository.findOneById(payload.jti);

        if (!row || row.kind !== 'refresh') {
            // Row missing = expired-and-swept or a pre-rotation legacy token
            // (hard cutover). Either way the client must re-authenticate.
            throw OAuth2GrantError.invalid('refresh token is unknown');
        }

        if (row.revokedAt) {
            throw OAuth2GrantError.invalid('refresh token has been revoked');
        }

        if (row.sessionId !== payload.session_id) {
            // The row is written with the token's own session_id and jti is
            // globally unique, so a mismatch means corruption / jti reuse — fail
            // closed rather than refresh or revoke against the wrong session.
            throw OAuth2GrantError.invalid('refresh token session mismatch');
        }

        // The session must belong to the token's subject and realm before
        // anything is consumed or revoked, so a token naming another
        // subject's session leaves that session untouched.
        const session = await this.sessionManager.findOneById(payload.session_id);

        if (!session) {
            throw JWTError.payloadPropertyInvalid('session_id');
        }

        if (!isTokenSession(session, payload)) {
            throw OAuth2GrantError.invalid('refresh token session mismatch');
        }

        const now = new Date();
        const nowISO = now.toISOString();

        const consumed = await this.sessionTokenRepository.markRefreshConsumed(payload.jti, nowISO);

        if (!consumed) {
            // Lost the atomic consume — either a replay of an already-rotated
            // token, or a benign concurrent-refresh race the grace window
            // absorbs.
            const withinGrace = await this.isWithinGraceWindow(payload.jti, now);

            if (!withinGrace) {
                await this.revokeFamily(row.sessionId, payload, nowISO);

                throw OAuth2GrantError.invalid('refresh token replay detected; session revoked');
            }
        }

        // Blocklist the presented refresh token in the cache so introspection
        // reports it inactive. Deliberately NOT a DB revoke — that would set
        // revoked_at and break the grace window.
        await this.tokenRepository.setInactive(payload.jti, payload.exp);

        await this.sessionManager.verify(session);

        // `userAgent` / `ipAddress` are pinned at creation and deliberately NOT
        // re-stamped from this request. A refresh does not have to come from the
        // subject's device: a server-side renderer holding the auth cookies (the
        // Nuxt admin console resolves the store during SSR) refreshes from its
        // own process, which used to rewrite the row to `node` plus the
        // renderer's address. That made the sessions UI show a user's own
        // session as an unknown device, and would have shown a genuinely foreign
        // session as theirs. `refresh()` still slides refreshedAt / seenAt /
        // expiresAt, so "last active" stays accurate.
        // A session revoked concurrently fails the refresh with a JWT error;
        // the token endpoint answers that as invalid_grant (RFC 6749 §5.2).
        try {
            await this.sessionManager.refresh(session);
        } catch (e) {
            if (isJWTError(e)) {
                throw OAuth2GrantError.invalid('the session has been revoked');
            }

            throw e;
        }

        // The session was resolved above, but nothing holds it. A concurrent
        // request can revoke it (a replay reaction on this same family, an
        // explicit logout, an admin force-logout, the sweeper) before the
        // issuers write their inventory rows, and the write is then rejected by
        // the session foreign key. The client the tokens are attributed to can
        // disappear in the same window, which the repository reports the same
        // way: both parents cascade onto `auth_session_tokens`, so either loss
        // has already deleted the presented token's own row. Refusing is
        // therefore correct in both cases, but it has to read as
        // `invalid_grant` rather than as an internal error: the presented token
        // is already consumed and cache-blocklisted, so there is nothing left
        // to retry with and re-authentication is the only way forward (issue
        // #3435). Anything else is a genuine fault and is rethrown untouched.
        // A refresh token carries no realm name: the subject's own realm
        // names it, so a token issued after a rename carries the current one.
        const realmClaims : Pick<OAuth2TokenPayload, 'realm_name'> = identity.data.realm ?
            { realm_name: identity.data.realm.name } :
            {};

        try {
            const [refreshToken, refreshTokenPayload] = await this.refreshTokenIssuer.issue({
                ...payload,
                ...realmClaims,
                ...(options.confirmation ? { cnf: options.confirmation } : {}),
                user_agent: options.userAgent ?? session.userAgent,
                remote_address: options.ipAddress ?? session.ipAddress,
                exp: this.refreshTokenIssuer.buildExp(),
                parent_id: payload.jti,
            });

            const [accessToken, accessTokenPayload] = await this.accessTokenIssuer.issue({
                ...payload,
                ...realmClaims,
                ...(options.confirmation ? { cnf: options.confirmation } : {}),
                user_agent: options.userAgent ?? session.userAgent,
                remote_address: options.ipAddress ?? session.ipAddress,
                exp: this.accessTokenIssuer.buildExp(),
                refresh_token_id: refreshTokenPayload.jti,
            });

            return buildOAuth2BearerTokenResponse({
                accessToken,
                accessTokenPayload,
                refreshToken,
                refreshTokenPayload,
            });
        } catch (e) {
            if (isSessionTokenRelationMissingError(e)) {
                this.logger?.debug('OAuth2 refresh token rotation lost a referenced row mid-flight', {
                    sessionId: payload.session_id,
                    clientId: payload.client_id,
                    jti: payload.jti,
                });

                throw OAuth2GrantError.invalid('the session has been revoked');
            }

            throw e;
        }
    }

    /**
     * The grace window (opt-in via `tokenRefreshGracePeriod`) absorbs benign
     * concurrent / multi-tab refreshes of the SAME still-current token. It is
     * scoped to the chain tip: a token whose descendant has already been
     * consumed is a stale ancestor (a real replay), never a grace re-use.
     */
    protected async isWithinGraceWindow(jti: string, now: Date) : Promise<boolean> {
        if (this.gracePeriod <= 0) {
            return false;
        }

        const current = await this.sessionTokenRepository.findOneById(jti);

        if (
            !current ||
            current.revokedAt !== null ||
            current.consumedAt === null ||
            (now.getTime() - new Date(current.consumedAt).getTime()) > this.gracePeriod * 1_000
        ) {
            return false;
        }

        // Grace applies ONLY to the most-recent consumed token: a consumed
        // descendant proves the rotation advanced past this one (stale replay).
        const chainAdvanced = await this.sessionTokenRepository.hasConsumedChild(jti);

        return !chainAdvanced;
    }

    /**
     * RFC 6819 §5.2.2.3 reaction strategy — revoke the whole token family
     * (the auth_sessions row) on replay: soft-revoke every session-token row,
     * blocklist their jtis in the cache, and delete the session so its access
     * tokens stop verifying on authup's own API.
     */
    protected async revokeFamily(sessionId: string, payload: OAuth2TokenPayload, at: string) : Promise<void> {
        const { jti } = payload;

        this.logger?.warn('OAuth2 refresh token replay detected; revoking session', {
            sessionId,
            jti,
        });

        await this.eventService?.record({
            scope: EventScope.OAUTH2,
            name: EventName.REFRESH_REPLAY_DETECTED,
            refType: EventRefType.SESSION,
            refId: sessionId,
            references: [
                { refType: payload.sub_kind as `${EntityType}`, refId: payload.sub ?? null },
                { refType: EntityType.CLIENT, refId: payload.client_id ?? null },
            ],
            sessionId,
            data: { jti },
        });
        this.metrics?.recordRefreshReplay();

        // Blocklisting is best-effort (cache) — settle all of them so one cache
        // failure cannot skip the rest or, worse, abort the session delete
        // below (the load-bearing part of the revocation). Pin each TTL to the
        // token's real expiry (unix seconds) so a long-lived refresh token
        // cannot resurface as active via introspection after the fallback 1h.
        const rows = await this.sessionTokenRepository.revokeBySessionId(sessionId, at);

        await Promise.allSettled(rows.map((row) => this.tokenRepository.setInactive(
            row.id,
            Math.floor(new Date(row.expiresAt).getTime() / 1_000),
        )));

        await this.sessionManager.revoke(sessionId);
    }
}
