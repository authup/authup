/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { IdentityType } from '@authup/core-kit';
import type { OAuth2TokenPayload } from '@authup/specs';
import type { IRealmRepository } from '../../../entities/index.ts';
import type { IIdentityResolver } from '../../../identity/index.ts';
import type {
    IOAuth2TokenClaimsResolver,
    OAuth2TokenClaims,
    OAuth2TokenClaimsResolverContext,
} from './types.ts';

export class OAuth2TokenClaimsResolver implements IOAuth2TokenClaimsResolver {
    protected identityResolver: IIdentityResolver;

    protected realmRepository: IRealmRepository;

    constructor(ctx: OAuth2TokenClaimsResolverContext) {
        this.identityResolver = ctx.identityResolver;
        this.realmRepository = ctx.realmRepository;
    }

    async resolve(input: OAuth2TokenPayload): Promise<OAuth2TokenClaims> {
        const output : OAuth2TokenClaims = {};

        if (input.realm_id) {
            const realm = await this.realmRepository.findOneById(input.realm_id);

            if (realm) {
                output.realm_name = realm.name;
            }
        }

        if (input.client_id) {
            const identity = await this.identityResolver.resolveById(IdentityType.CLIENT, input.client_id);

            if (identity) {
                output.client_name = identity.data.name;
            }
        }

        return output;
    }
}
