/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2TokenPayload } from '@authup/specs';
import { JWTError, OAuth2TokenKind } from '@authup/specs';
import type { Identity } from '@authup/core-kit';
import type { IOAuth2OpenIDClaimsResolver } from '../../../openid/index.ts';
import type { IOAuth2TokenSigner } from '../../signer/index.ts';
import type { IOAuth2TokenRepository } from '../../repository/index.ts';
import { OAuth2BaseTokenIssuer } from '../base.ts';
import type { OAuth2TokenIssuerResponse } from '../types.ts';
import type { IOAuth2OpenIDTokenIssuer, OAuth2OpenIDTokenIssuerContext } from './types.ts';
import type { IIdentityResolver } from '../../../../identity/index.ts';

export class OAuth2OpenIDTokenIssuer extends OAuth2BaseTokenIssuer implements IOAuth2OpenIDTokenIssuer {
    protected repository: IOAuth2TokenRepository;

    protected signer : IOAuth2TokenSigner;

    protected identityResolver : IIdentityResolver;

    protected claimsResolver: IOAuth2OpenIDClaimsResolver;

    constructor(ctx: OAuth2OpenIDTokenIssuerContext) {
        super(ctx.options);

        this.repository = ctx.repository;
        this.signer = ctx.signer;

        this.identityResolver = ctx.identityResolver;
        this.claimsResolver = ctx.claimsResolver;
    }

    async issue(input: OAuth2TokenPayload = {}) : Promise<OAuth2TokenIssuerResponse> {
        if (!input.sub_kind) {
            throw JWTError.payloadPropertyInvalid('sub_kind');
        }

        if (!input.sub) {
            throw JWTError.payloadPropertyInvalid('sub');
        }

        const identity = await this.identityResolver.resolveById(
            input.sub_kind,
            input.sub,
        );

        if (!identity) {
            throw JWTError.payloadInvalid();
        }

        return this.issueWithIdentity(input, identity);
    }

    async issueWithIdentity(
        input: OAuth2TokenPayload,
        identity: Identity,
    ): Promise<OAuth2TokenIssuerResponse> {
        const claims = await this.claimsResolver.resolve(identity, { scope: input.scope, clientId: input.client_id });

        const utc = Math.floor(new Date().getTime() / 1000);

        const iss = this.buildIss(input);

        const data = await this.repository.insert({
            ...input,
            ...claims,
            kind: OAuth2TokenKind.ID_TOKEN,
            // Real authentication time when threaded from the authorize flow
            // (the session's creation instant); fall back to issuance time only
            // for session-less id_token issuance. `sid` rides via ...input.
            auth_time: typeof input.auth_time === 'number' ? input.auth_time : utc,
            exp: this.buildExp(input),
            ...(iss ? { iss } : {}),
            ...(input.client_id ? { aud: input.client_id } : {}),
        });

        const token = await this.signer.sign(data);

        await this.repository.saveWithSignature(data, token);

        return [token, data];
    }
}
