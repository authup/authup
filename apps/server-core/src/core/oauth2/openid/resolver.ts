/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Identity } from '@authup/core-kit';
import { ScopeName } from '@authup/core-kit';
import { pickRecord } from '@authup/kit';
import type { OpenIDClaims } from '@authup/specs';
import { OAuth2SubKind, hasOAuth2Scopes } from '@authup/specs';
import { OAuth2ScopeAttributesResolver } from '../scope/index.ts';
import { OAuth2OpenIDClaimsBuilder } from './claims.ts';
import type { IOAuth2OpenIDClaimsResolver, OAuth2OpenIDClaimsResolverContext, OAuth2OpenIDClaimsResolverInput } from './types.ts';

export class OAuth2OpenIDClaimsResolver implements IOAuth2OpenIDClaimsResolver {
    protected identityRoleProvider : OAuth2OpenIDClaimsResolverContext['identityRoleProvider'];

    protected attributesResolver : OAuth2ScopeAttributesResolver;

    protected claimsBuilder : OAuth2OpenIDClaimsBuilder;

    constructor(ctx: OAuth2OpenIDClaimsResolverContext) {
        this.identityRoleProvider = ctx.identityRoleProvider;
        this.attributesResolver = new OAuth2ScopeAttributesResolver();
        this.claimsBuilder = new OAuth2OpenIDClaimsBuilder();
    }

    async resolve(identity: Identity, input: OAuth2OpenIDClaimsResolverInput) : Promise<OpenIDClaims> {
        const scope = input.scope ?? '';
        const keys = this.attributesResolver.resolveFor(identity.type as OAuth2SubKind, scope);
        const claims : OpenIDClaims = this.claimsBuilder.fromIdentity({
            ...identity,
            data: pickRecord(identity.data as Record<string, any>, keys),
        } as Identity);

        // Not implied by `global`: the web kit keeps the id_token in a cookie,
        // which a long role list would push over the size limit.
        if (identity.type === OAuth2SubKind.USER && hasOAuth2Scopes(scope, ScopeName.ROLES)) {
            const { realmId } = identity.data;
            const roles = await this.identityRoleProvider.getRolesFor({ type: identity.type, id: identity.data.id });

            claims.roles = [...new Set(
                roles
                    .filter((role) => (!role.realmId || role.realmId === realmId) &&
                        (!role.clientId || role.clientId === input.clientId))
                    .map((role) => role.name),
            )].sort();
        }

        return claims;
    }
}
