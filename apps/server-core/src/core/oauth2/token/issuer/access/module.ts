/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2TokenPayload } from '@authup/specs';
import { OAuth2TokenKind } from '@authup/specs';
import type { IOAuth2TokenSigner } from '../../signer/index.ts';
import type { IOAuth2TokenRepository } from '../../repository/index.ts';
import type { ISessionTokenRepository } from '../../../session-token/index.ts';
import { OAuth2BaseTokenIssuer } from '../base.ts';
import type {
    IOAuth2TokenIssuer,
    OAuth2TokenIssuerOptions,
    OAuth2TokenIssuerResponse,
} from '../types.ts';
import type { IOAuth2TokenClaimsResolver } from '../../claims/index.ts';

export class OAuth2AccessTokenIssuer extends OAuth2BaseTokenIssuer implements IOAuth2TokenIssuer {
    protected repository: IOAuth2TokenRepository;

    protected signer : IOAuth2TokenSigner;

    protected sessionTokenRepository?: ISessionTokenRepository;

    constructor(
        repository: IOAuth2TokenRepository,
        signer: IOAuth2TokenSigner,
        options: OAuth2TokenIssuerOptions = {},
        sessionTokenRepository?: ISessionTokenRepository,
        claimsResolver?: IOAuth2TokenClaimsResolver,
    ) {
        super(options, claimsResolver);

        this.repository = repository;
        this.signer = signer;
        this.sessionTokenRepository = sessionTokenRepository;
    }

    async issue(
        payload: OAuth2TokenPayload = {},
    ) : Promise<OAuth2TokenIssuerResponse> {
        const input = await this.withResolvedClaims(payload);

        const iss = this.buildIss(input);

        const accessClaims = this.tokenClaimsResolver ?
            await this.tokenClaimsResolver.resolveAccess(input) :
            {};

        const data = await this.repository.insert({
            ...input,
            kind: OAuth2TokenKind.ACCESS,
            exp: this.buildExp(input),
            ...(iss ? { iss } : {}),
            ...accessClaims,
        });

        const token = await this.signer.sign(data);

        await this.repository.saveWithSignature(data, token);

        if (
            this.sessionTokenRepository &&
            data.session_id &&
            data.jti &&
            typeof data.exp === 'number'
        ) {
            await this.sessionTokenRepository.create({
                id: data.jti,
                sessionId: data.session_id,
                // Per-application attribution (plan 086). The same client the
                // payload was minted for, so the row needs no extra lookup.
                clientId: data.client_id ?? null,
                kind: 'access',
                refreshTokenId: input.refresh_token_id ?? null,
                ipAddress: data.remote_address ?? '',
                userAgent: data.user_agent ?? '',
                expiresAt: new Date(data.exp * 1000).toISOString(),
            });
        }

        return [token, data];
    }
}
