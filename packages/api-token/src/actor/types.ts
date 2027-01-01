/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ActorContext, AuthorizationSnapshot } from '@authup/access';
import type { ApiToken } from '../token/index.ts';

export type ApiTokenActor = ActorContext &
    Required<Pick<ActorContext, 'identity' | 'grants'>> &
    {
        snapshot: AuthorizationSnapshot,
        /** What the request was made with. No policy reads it. */
        token: ApiToken,
    };
