/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2AuthorizationCode } from '@authup/core-kit';
import type { OAuth2TokenPayload } from '@authup/specs';
import type { ISessionTokenRepository } from '../../../session-token/index.ts';
import type { IOAuth2TokenRevoker } from '../../../token/index.ts';
import type { IOAuth2AuthorizationCodeRepository } from '../repository/index.ts';
import { OAUTH2_AUTHORIZATION_CODE_REDEMPTION_MAX_AGE } from './constants.ts';
import type { IOAuth2AuthorizationCodeRedemptionManager, OAuth2AuthorizationCodeRedemptionManagerContext } from './types.ts';

export class OAuth2AuthorizationCodeRedemptionManager implements IOAuth2AuthorizationCodeRedemptionManager {
    protected repository: IOAuth2AuthorizationCodeRepository;

    protected sessionTokenRepository: ISessionTokenRepository;

    protected tokenRevoker: IOAuth2TokenRevoker;

    constructor(ctx: OAuth2AuthorizationCodeRedemptionManagerContext) {
        this.repository = ctx.repository;
        this.sessionTokenRepository = ctx.sessionTokenRepository;
        this.tokenRevoker = ctx.tokenRevoker;
    }

    async record(
        code: OAuth2AuthorizationCode,
        accessToken: OAuth2TokenPayload,
        refreshToken: OAuth2TokenPayload,
    ): Promise<void> {
        if (!code.client_id || !accessToken.jti || !refreshToken.jti || !refreshToken.session_id) {
            return;
        }

        await this.repository.saveRedemption(code.id, {
            client_id: code.client_id,
            session_id: refreshToken.session_id,
            access_token_id: accessToken.jti,
            refresh_token_id: refreshToken.jti,
        }, { maxAge: OAUTH2_AUTHORIZATION_CODE_REDEMPTION_MAX_AGE });
    }

    async revoke(code: string, clientId: string): Promise<void> {
        const redemption = await this.repository.findRedemption(code);

        if (!redemption || redemption.client_id !== clientId) {
            return;
        }

        const tokens = await this.sessionTokenRepository.findBySessionId(redemption.session_id);
        const chain = new Set([redemption.refresh_token_id]);

        // a Set visits the entries added while it is iterated, so this follows
        // the rotation chain whatever order the rows arrive in
        for (const parentId of chain) {
            for (const token of tokens) {
                if (token.parentId === parentId) {
                    chain.add(token.id);
                }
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
}
