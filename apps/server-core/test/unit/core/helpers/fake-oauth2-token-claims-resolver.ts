/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2TokenPayload } from '@authup/specs';
import type {
    IOAuth2TokenClaimsResolver,
    OAuth2TokenAccessClaims,
    OAuth2TokenClaims,
} from '../../../../src/core/oauth2/token/claims/types.ts';

export class FakeOAuth2TokenClaimsResolver implements IOAuth2TokenClaimsResolver {
    public resolveCalls: OAuth2TokenPayload[];

    public resolveAccessCalls: OAuth2TokenPayload[];

    private claims: OAuth2TokenClaims;

    private accessClaims: OAuth2TokenAccessClaims;

    constructor(claims: OAuth2TokenClaims = {}, accessClaims: OAuth2TokenAccessClaims = {}) {
        this.resolveCalls = [];
        this.resolveAccessCalls = [];
        this.claims = claims;
        this.accessClaims = accessClaims;
    }

    async resolve(input: OAuth2TokenPayload): Promise<OAuth2TokenClaims> {
        this.resolveCalls.push(input);

        return { ...this.claims };
    }

    async resolveAccess(input: OAuth2TokenPayload): Promise<OAuth2TokenAccessClaims> {
        this.resolveAccessCalls.push(input);

        return { ...this.accessClaims };
    }
}
