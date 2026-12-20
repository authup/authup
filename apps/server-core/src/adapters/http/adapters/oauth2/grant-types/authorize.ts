/*
 * Copyright (c) 2025-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2AuthorizationCode } from '@authup/core-kit';
import type { OAuth2TokenGrantResponse, OAuth2TokenPayload } from '@authup/specs';
import { isClientPublic } from '@authup/core-kit';
import { OAuth2RequestError, OAuth2TokenGrant } from '@authup/specs';
import { readRequestBody } from '@routup/basic/body';
import { useRequestQuery } from '@routup/basic/query';
import type { IAppEvent } from 'routup';
import { getRequestHeader, getRequestIP } from 'routup';
import { OAuth2AuthorizeGrant, assertClientGrantAllowed } from '../../../../../core/index.ts';
import type {
    IAuthFlowMetrics,
    IEventService,
    IOAuth2AccessPolicyEvaluator,
    IOAuth2AuthorizationCodeRepository,
    IOAuth2AuthorizationCodeVerifier,
    IOAuth2TokenRevoker,
    IRealmRepository,
    ISessionTokenRepository,
    OAuth2AuthorizationCodeRedemption,
    OAuth2ClientAuthenticator,
} from '../../../../../core/index.ts';
import type { HTTPOAuth2AuthorizeGrantContext, IHTTPOAuth2Grant } from './types.ts';
import type { CertificateSource } from '../../../request/index.ts';
import {
    assertAccessPolicyBackstop,
    extractClientCredentialsFromRequest,
    extractOAuth2ClientCertificateEvidence,
    readRealmHint,
} from './utils/index.ts';

export class HTTPOAuth2AuthorizeGrant extends OAuth2AuthorizeGrant implements IHTTPOAuth2Grant {
    protected codeVerifier : IOAuth2AuthorizationCodeVerifier;

    protected codeRepository : IOAuth2AuthorizationCodeRepository;

    protected tokenRevoker : IOAuth2TokenRevoker;

    protected sessionTokenRepository : ISessionTokenRepository;

    protected clientAuthenticator : OAuth2ClientAuthenticator;

    protected realmRepository : IRealmRepository;

    protected accessPolicyEvaluator? : IOAuth2AccessPolicyEvaluator;

    protected eventService? : IEventService;

    protected metrics? : IAuthFlowMetrics;

    protected certificateSource: CertificateSource;

    constructor(ctx: HTTPOAuth2AuthorizeGrantContext) {
        super(ctx);

        this.codeVerifier = ctx.codeVerifier;
        this.codeRepository = ctx.codeRepository;
        this.tokenRevoker = ctx.tokenRevoker;
        this.sessionTokenRepository = ctx.sessionTokenRepository;
        this.clientAuthenticator = ctx.clientAuthenticator;
        this.realmRepository = ctx.realmRepository;
        this.accessPolicyEvaluator = ctx.accessPolicyEvaluator;
        this.eventService = ctx.eventService;
        this.metrics = ctx.metrics;
        this.certificateSource = ctx.certificateSource ?? 'disabled';
    }

    async runWithRequest(event: IAppEvent): Promise<OAuth2TokenGrantResponse> {
        const body = await readRequestBody(event);
        const query = useRequestQuery(event);

        const code = this.pickStringParam(body, query, 'code');
        const redirectUri = this.pickStringParam(body, query, 'redirect_uri');
        const codeVerifier = this.pickStringParam(body, query, 'code_verifier');

        if (!code) {
            throw OAuth2RequestError.malformed();
        }

        const { clientId, clientSecret } = await extractClientCredentialsFromRequest(event);
        const realm = await this.realmRepository.resolve(readRealmHint(body, query), true);
        const certificateEvidence = await extractOAuth2ClientCertificateEvidence(event, this.certificateSource);

        const client = await this.clientAuthenticator.authenticate(
            clientId,
            clientSecret,
            realm.id,
            certificateEvidence,
        );
        const confirmation = this.clientAuthenticator.resolveTokenBinding(client, certificateEvidence);

        assertClientGrantAllowed(client, OAuth2TokenGrant.AUTHORIZATION_CODE);

        await this.revokeRedeemedTokens(code, client.id);

        const entity = await this.codeVerifier.verify(code, {
            redirectUri,
            codeVerifier,
            clientId: client.id,
            clientIsPublic: isClientPublic(client),
            realmId: client.realmId,
        });

        // Application access policy (plan 052), /token backstop: a code
        // minted before the policy was attached (or outside authorize())
        // must not redeem.
        await assertAccessPolicyBackstop({
            client,
            grantType: OAuth2TokenGrant.AUTHORIZATION_CODE,
            subject: {
                type: entity.sub_kind,
                id: entity.sub,
                realmId: entity.realm_id ?? null,
                realmName: entity.realm_name ?? null,
                clientId: entity.client_id ?? null,
            },
            sessionId: entity.session_id ?? null,
            request: {
                ipAddress: getRequestIP(event),
                userAgent: getRequestHeader(event, 'user-agent'),
            },
            evaluator: this.accessPolicyEvaluator,
            eventService: this.eventService,
            metrics: this.metrics,
        });

        return this.runWith(entity, {
            confirmation,
            ipAddress: getRequestIP(event) ?? undefined,
            userAgent: getRequestHeader(event, 'user-agent') ?? undefined,
        });
    }

    /**
     * RFC 6749 §4.1.2: a code presented a second time revokes the tokens it
     * was redeemed for, the rotated ones included. Only for the client it was
     * issued to, and never the session, which other applications share.
     */
    protected async revokeRedeemedTokens(code: string, clientId: string): Promise<void> {
        const redemption = await this.codeRepository.findRedemption(code);

        if (!redemption || redemption.client_id !== clientId) {
            return;
        }

        const chain = new Set([redemption.refresh_token_id]);
        const tokens = (await this.sessionTokenRepository.findBySessionId(redemption.session_id))
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

        for (const token of tokens) {
            if (token.parentId && chain.has(token.parentId)) {
                chain.add(token.id);
            }
        }

        for (const token of tokens) {
            if (
                chain.has(token.id) ||
                token.id === redemption.access_token_id ||
                (token.refreshTokenId && chain.has(token.refreshTokenId))
            ) {
                await this.tokenRevoker.revoke({
                    jti: token.id,
                    exp: Math.floor(new Date(token.expiresAt).getTime() / 1000),
                });
            }
        }
    }

    protected override async onTokensIssued(
        code: OAuth2AuthorizationCode,
        accessToken: OAuth2TokenPayload,
        refreshToken: OAuth2TokenPayload,
    ): Promise<void> {
        if (!code.client_id || !accessToken.jti || !refreshToken.jti || !refreshToken.session_id || !refreshToken.exp) {
            return;
        }

        const redemption : OAuth2AuthorizationCodeRedemption = {
            client_id: code.client_id,
            session_id: refreshToken.session_id,
            access_token_id: accessToken.jti,
            refresh_token_id: refreshToken.jti,
        };

        await this.codeRepository.saveRedemption(code.id, redemption, { maxAge: Math.max(1, refreshToken.exp - Math.floor(Date.now() / 1000)) });
    }

    protected pickStringParam(
        body: Record<string, any> | undefined,
        query: Record<string, any> | undefined,
        key: string,
    ): string | undefined {
        const value = body?.[key] ?? query?.[key];

        return typeof value === 'string' && value.length > 0 ? value : undefined;
    }
}
