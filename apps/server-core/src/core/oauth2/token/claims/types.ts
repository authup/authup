/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2TokenPayload } from '@authup/specs';
import type { IRealmRepository } from '../../../entities/index.ts';
import type { IIdentityResolver, IIdentityRoleProvider } from '../../../identity/index.ts';

export type OAuth2TokenClaims = Pick<OAuth2TokenPayload, 'realm_name' | 'client_name'>;

export type OAuth2TokenAccessClaims = Pick<OAuth2TokenPayload, 'realm_access' | 'global_access'>;

export type OAuth2TokenClaimsResolverContext = {
    identityResolver: IIdentityResolver,
    realmRepository: IRealmRepository,
    identityRoleProvider: IIdentityRoleProvider,
};

export interface IOAuth2TokenClaimsResolver {
    /**
     * The claims a token carries about the records its ids name: the name of
     * its realm and of its client, read when the token is issued so a token
     * issued after a rename carries the current one. A record that does not
     * resolve yields no claim.
     */
    resolve(input: OAuth2TokenPayload): Promise<OAuth2TokenClaims>;

    /**
     * The names of the subject's roles an access token carries, split into
     * the ones of the token's realm and the global ones. A token without a
     * subject yields no claim.
     */
    resolveAccess(input: OAuth2TokenPayload): Promise<OAuth2TokenAccessClaims>;
}
