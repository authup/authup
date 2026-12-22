/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { IdentityType } from '@authup/core-kit';
import type { OAuth2TokenPayload } from '@authup/specs';
import type { IRealmRepository } from '../../../entities/index.ts';
import type { IIdentityResolver, IIdentityRoleProvider } from '../../../identity/index.ts';
import type {
    IOAuth2TokenClaimsResolver,
    OAuth2TokenAccessClaims,
    OAuth2TokenClaims,
    OAuth2TokenClaimsResolverContext,
} from './types.ts';

export class OAuth2TokenClaimsResolver implements IOAuth2TokenClaimsResolver {
    protected identityResolver: IIdentityResolver;

    protected realmRepository: IRealmRepository;

    protected identityRoleProvider: IIdentityRoleProvider;

    constructor(ctx: OAuth2TokenClaimsResolverContext) {
        this.identityResolver = ctx.identityResolver;
        this.realmRepository = ctx.realmRepository;
        this.identityRoleProvider = ctx.identityRoleProvider;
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

    async resolveAccess(input: OAuth2TokenPayload): Promise<OAuth2TokenAccessClaims> {
        if (!input.sub || !input.sub_kind) {
            return {};
        }

        const roles = await this.identityRoleProvider.getRolesFor({
            type: input.sub_kind,
            id: input.sub,
            clientId: input.client_id,
            realmId: input.realm_id,
            realmName: input.realm_name,
        });

        const realmRoles: string[] = [];
        const globalRoles: string[] = [];

        for (const role of roles) {
            if (!role.realmId) {
                globalRoles.push(role.name);
            } else if (input.realm_id && role.realmId === input.realm_id) {
                realmRoles.push(role.name);
            }
        }

        return {
            realm_access: { roles: realmRoles },
            global_access: { roles: globalRoles },
        };
    }
}
