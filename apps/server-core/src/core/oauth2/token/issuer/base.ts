/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { IdentityType } from '@authup/core-kit';
import type { OAuth2TokenPayload } from '@authup/specs';
import type { IIdentityResolver } from '../../../identity/index.ts';
import type {
    IOAuth2TokenIssuer,
    OAuth2TokenIssuerOptions,
    OAuth2TokenIssuerResponse,
} from './types.ts';

export abstract class OAuth2BaseTokenIssuer implements IOAuth2TokenIssuer {
    protected options: OAuth2TokenIssuerOptions;

    protected identityResolver?: IIdentityResolver;

    // ------------------------------------------------------------------

    protected constructor(options?: OAuth2TokenIssuerOptions, identityResolver?: IIdentityResolver) {
        this.options = options || {};
        this.identityResolver = identityResolver;
    }

    // ------------------------------------------------------------------

    abstract issue(input: OAuth2TokenPayload): Promise<OAuth2TokenIssuerResponse>;

    // ------------------------------------------------------------------

    /**
     * The name of the client the token is issued for, read at issue so a
     * token refreshed after a rename carries the current one.
     */
    protected async buildClientClaims(input: OAuth2TokenPayload) : Promise<Pick<OAuth2TokenPayload, 'client_name'>> {
        if (!this.identityResolver || !input.client_id) {
            return {};
        }

        const identity = await this.identityResolver.resolveById(IdentityType.CLIENT, input.client_id);

        if (!identity) {
            return {};
        }

        return { client_name: identity.data.name };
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
