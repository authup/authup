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
import type { IAppEvent } from 'routup';
import type { OpenIDUserInfo } from '../../../../../core/index.ts';
import { buildOpenIDUserInfo } from '../../../../../core/index.ts';
import { ForceLoggedInMiddleware } from '../../../middleware/index.ts';
import { useRequestIdentityOrFail, useRequestScopes } from '../../../request/index.ts';

/**
 * The OIDC userinfo endpoint (advertised via discovery). It serves a FLAT
 * claims document: it must never adopt the `{ data, meta }` entity-record
 * envelope nor the entity's own field names, which is why it is a dedicated
 * route instead of an alias of `GET /users/@me`.
 */
@DTags('auth')
@DController('/userinfo')
export class UserInfoController {
    @DGet('', [ForceLoggedInMiddleware])
    async get(
        @DContext() event: IAppEvent,
    ): Promise<OpenIDUserInfo> {
        return buildOpenIDUserInfo(
            useRequestIdentityOrFail(event).raw,
            useRequestScopes(event),
        );
    }
}
