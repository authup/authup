/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client } from '@authup/core-kit';
import type { IAppEvent } from 'routup';

const sym = Symbol('RForwardAuthClient');

/**
 * The client whose certificate this request proves. Set by the forward-auth
 * branch of the authorization middleware alone, so it is what admits a
 * request to that endpoint: the request identity may stem from a bearer.
 */
export function useRequestForwardAuthClient(event: IAppEvent) : Client | undefined {
    return event.store[sym] as Client | undefined;
}

export function setRequestForwardAuthClient(event: IAppEvent, client: Client) : void {
    event.store[sym] = client;
}
