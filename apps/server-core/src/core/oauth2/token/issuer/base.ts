/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2TokenPayload } from '@authup/specs';
import type { IOAuth2TokenClaimsResolver } from '../claims/index.ts';
import type {
    IOAuth2TokenIssuer,
    OAuth2TokenIssuerOptions,
    OAuth2TokenIssuerResponse,
} from './types.ts';

export abstract class OAuth2BaseTokenIssuer implements IOAuth2TokenIssuer {
    protected options: OAuth2TokenIssuerOptions;

    protected tokenClaimsResolver?: IOAuth2TokenClaimsResolver;

    // ------------------------------------------------------------------

    protected constructor(options?: OAuth2TokenIssuerOptions, claimsResolver?: IOAuth2TokenClaimsResolver) {
        this.options = options || {};
        this.tokenClaimsResolver = claimsResolver;
    }

    // ------------------------------------------------------------------

    abstract issue(input: OAuth2TokenPayload): Promise<OAuth2TokenIssuerResponse>;

    // ------------------------------------------------------------------

    /**
     * The input with the claims the resolver reads from the records laid
     * over it. A claim the resolver does not answer keeps the input's value.
     */
    protected async withResolvedClaims(input: OAuth2TokenPayload) : Promise<OAuth2TokenPayload> {
        if (!this.tokenClaimsResolver) {
            return input;
        }

        return {
            ...input,
            ...await this.tokenClaimsResolver.resolve(input),
        };
    }

    buildIss(input: OAuth2TokenPayload = {}) : string | undefined {
        if (!this.options.issuer) {
            return undefined;
        }

        // Strip a trailing slash so a configured issuer like
        // `https://auth.example.com/` doesn't produce a malformed
        // `https://auth.example.com//realms/master`.
        const base = this.options.issuer.replace(/\/+$/, '');

        if (input.realm_name) {
            return `${base}/realms/${input.realm_name}`;
        }

        return base;
    }

    /**
     * Build utc expire time (in seconds).
     *
     * @param input
     */
    buildExp(input: OAuth2TokenPayload = {}) : number {
        if (input.exp) {
            return input.exp;
        }

        const utc = Math.floor(new Date().getTime() / 1000);

        if (this.options.maxAge) {
            return utc + this.options.maxAge;
        }

        return utc + 3_600;
    }
}
