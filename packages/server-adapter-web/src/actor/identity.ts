/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ActorIdentity } from '@authup/access';
import { UnauthorizedError } from '@authup/errors';

export function assertIdentity(identity: ActorIdentity | undefined) : ActorIdentity {
    if (!identity) {
        throw new UnauthorizedError();
    }

    return identity;
}
