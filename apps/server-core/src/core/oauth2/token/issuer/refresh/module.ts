/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { pickRecord } from '@authup/kit';
import type { OAuth2TokenPayload } from '@authup/specs';
import { OAuth2TokenKind } from '@authup/specs';
import type { IOAuth2TokenSigner } from '../../signer/index.ts';
import type { IOAuth2TokenRepository } from '../../repository/index.ts';
import type { ISessionTokenRepository } from '../../../session-token/index.ts';
import type { IRealmRepository } from '../../../../entities/index.ts';
import { OAuth2BaseTokenIssuer } from '../base.ts';
import type {
    IOAuth2TokenIssuer,
    OAuth2TokenIssuerOptions,
    OAuth2TokenIssuerResponse,
} from '../types.ts';

export class OAuth2RefreshTokenIssuer extends OAuth2BaseTokenIssuer implements IOAuth2TokenIssuer {
    protected repository: IOAuth2TokenRepository;

    protected signer : IOAuth2TokenSigner;

    protected sessionTokenRepository?: ISessionTokenRepository;

    constructor(
        repository: IOAuth2TokenRepository,
        signer: IOAuth2TokenSigner,
        options: OAuth2TokenIssuerOptions = {},
        sessionTokenRepository?: ISessionTokenRepository,
        realmRepository?: IRealmRepository,
    ) {
        super(options, undefined, realmRepository);

        this.repository = repository;
        this.signer = signer;
        this.sessionTokenRepository = sessionTokenRepository;
    }

    async issue(
        input: OAuth2TokenPayload = {},
    ) : Promise<OAuth2TokenIssuerResponse> {
        const iss = this.buildIss({
            ...input,
            ...await this.buildRealmClaims(input),
        });

        // Only authup reads a refresh token, so it carries what the refresh
        // grant validates and what the next access token is built from, and
        // nothing else: a claim has to be named here to ride it. The request
        // metadata and the lineage live on the token row, and both names are
        // resolved from the records when a token is issued.
        const claims = pickRecord(input, [
            'sub',
            'sub_kind',
            'aud',
            'iat',
            'realm_id',
            'client_id',
            'session_id',
            'sid',
            'auth_time',
            'amr',
            'acr',
            'scope',
            'cnf',
            'cap',
            'act',
        ]);

        const data = await this.repository.insert({
            ...claims,
            kind: OAuth2TokenKind.REFRESH,
            exp: this.buildExp(input),
            ...(iss ? { iss } : {}),
        });

        const token = await this.signer.sign(data);

        await this.repository.saveWithSignature(data, token);

        if (
            this.sessionTokenRepository &&
            data.session_id && data.jti &&
            typeof data.exp === 'number'
        ) {
            await this.sessionTokenRepository.create({
                id: data.jti,
                sessionId: data.session_id,
                // Per-application attribution (plan 086). The same client the
                // payload was minted for, so the row needs no extra lookup.
                clientId: data.client_id ?? null,
                kind: 'refresh',
                parentId: input.parent_id ?? null,
                ipAddress: input.remote_address ?? '',
                userAgent: input.user_agent ?? '',
                expiresAt: new Date(data.exp * 1000).toISOString(),
            });
        }

        return [token, data];
    }
}
