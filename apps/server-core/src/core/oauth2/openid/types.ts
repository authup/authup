/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Identity } from '@authup/core-kit';
import type { OpenIDClaims } from '@authup/specs';
import type { IIdentityRoleProvider } from '../../identity/index.ts';

export type OAuth2OpenIDClaimsResolverContext = {
    identityRoleProvider: IIdentityRoleProvider,
};

export type OAuth2OpenIDClaimsResolverInput = {
    scope?: string | string[] | null,
    /**
     * The client the token is issued for. A role owned by another client is
     * left out, like its permissions.
     */
    clientId?: string | null,
};

export interface IOAuth2OpenIDClaimsResolver {
    /**
     * The claims about a subject the granted scope covers, the same for the
     * id_token and the userinfo endpoint.
     */
    resolve(identity: Identity, input: OAuth2OpenIDClaimsResolverInput): Promise<OpenIDClaims>;
}
