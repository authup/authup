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
    DTags,
} from '@routup/decorators';
import { PermissionError } from '@authup/access';
import type { User } from '@authup/core-kit';
import { pickRecord } from '@authup/kit';
import type { OpenIDClaims } from '@authup/specs';
import { OAuth2SubKind } from '@authup/specs';
import type { IAppEvent } from 'routup';
import { OAuth2OpenIDClaimsBuilder, OAuth2ScopeAttributesResolver } from '../../../../../core/index.ts';
import { ForceLoggedInMiddleware } from '../../../middleware/index.ts';
import { useRequestIdentityOrFail, useRequestScopes } from '../../../request/index.ts';

/**
 * The OIDC userinfo endpoint (advertised via discovery). It serves a FLAT
 * claims document: it must never adopt the `{ data, meta }` entity-record
 * envelope nor the entity's own field names, which is why it is a dedicated
 * route instead of an alias of `GET /users/@me`.
 *
 * `sub` is always present (OIDC Core 5.3.2: a relying party discards a response
 * without it), the other claims follow the token's scopes. A client subject is
 * refused: a relying party reads a successful answer as a user having signed in.
 */
@DTags('auth')
@DController('/userinfo')
export class UserInfoController {
    @DGet('', [ForceLoggedInMiddleware])
    async get(
        @DContext() event: IAppEvent,
    ): Promise<OpenIDClaims & { sub: string }> {
        const { raw: identity } = useRequestIdentityOrFail(event);

        if (identity.type !== OAuth2SubKind.USER) {
            throw new PermissionError({ message: 'The userinfo endpoint serves user tokens only.' });
        }

        const attributes = new OAuth2ScopeAttributesResolver().resolveForUser(useRequestScopes(event));
        const claims = new OAuth2OpenIDClaimsBuilder().fromUser(
            pickRecord(identity.data, attributes as (keyof User)[]) as User,
        );

        return { ...claims, sub: identity.data.id };
    }
}
