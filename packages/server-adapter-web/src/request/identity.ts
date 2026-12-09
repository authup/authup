/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ActorIdentity } from '@authup/access';
import { UnauthorizedError } from '@authup/errors';

const store = new WeakMap<Request, ActorIdentity>();

export function setRequestIdentity(request: Request, identity: ActorIdentity | undefined) : void {
    if (identity) {
        store.set(request, identity);
    } else {
        store.delete(request);
    }
}

export function useRequestIdentity(request: Request) : ActorIdentity | undefined {
    return store.get(request);
}

export function assertRequestIdentity(request: Request) : ActorIdentity {
    const identity = store.get(request);

    if (!identity) {
        throw new UnauthorizedError();
    }

    return identity;
}
