/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    DContext,
    DController,
    DGet,
    DPost,
    DTags,
} from '@routup/decorators';
import { PermissionError } from '@authup/access';
import { OAuth2SubKind } from '@authup/specs';
import type { IAppEvent } from 'routup';
import type { IOAuth2OpenIDClaimsResolver } from '../../../../../core/index.ts';
import { ForceLoggedInMiddleware } from '../../../middleware/index.ts';
import { useRequestIdentityOrFail, useRequestScopes, useRequestTokenPayload } from '../../../request/index.ts';
import type { UserInfoControllerContext, UserInfoResponse } from './types.ts';

/**
 * The OIDC userinfo endpoint (advertised via discovery). It serves a FLAT
 * claims document: it must never adopt the `{ data, meta }` entity-record
 * envelope nor the entity's own field names, which is why it is a dedicated
 * route instead of an alias of `GET /users/@me`.
 *
 * `sub` is always present (OIDC Core 5.3.2: a relying party discards a response
 * without it), the other claims follow the token's scopes. A client subject is
 * refused: a relying party reads a successful answer as a user having signed in.
 *
 * `id` repeats `sub` for a transition period: relying parties written against
 * the record-shaped answer before #4132 read the user id from it.
 */
@DTags('auth')
@DController('/userinfo')
export class UserInfoController {
    protected claimsResolver: IOAuth2OpenIDClaimsResolver;

    constructor(ctx: UserInfoControllerContext) {
        this.claimsResolver = ctx.claimsResolver;
    }

    @DGet('', [ForceLoggedInMiddleware])
    async get(@DContext() event: IAppEvent): Promise<UserInfoResponse> {
        return this.resolve(event);
    }

    /**
     * OpenID Connect Core 5.3: POST is as good as GET, and may carry the token
     * as the `access_token` form parameter (read by the authorization middleware).
     */
    @DPost('', [ForceLoggedInMiddleware])
    async post(@DContext() event: IAppEvent): Promise<UserInfoResponse> {
        return this.resolve(event);
    }

    protected async resolve(event: IAppEvent): Promise<UserInfoResponse> {
        const { raw: identity } = useRequestIdentityOrFail(event);

        if (identity.type !== OAuth2SubKind.USER) {
            throw new PermissionError({ message: 'The userinfo endpoint serves user tokens only.' });
        }

        const claims = await this.claimsResolver.resolve(identity, {
            scope: useRequestScopes(event),
            clientId: useRequestTokenPayload(event)?.client_id,
        });

        return {
            ...claims,
            sub: identity.data.id,
            id: identity.data.id,
        };
    }
}
