/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client } from '@authup/core-kit';
import type { IAppEvent } from 'routup';

const clientSymbol = Symbol('RForwardAuthClient');
const refusalSymbol = Symbol('RForwardAuthRefusal');

/**
 * The client whose certificate this request proves. Set by the forward-auth
 * branch of the authorization middleware alone, so it is what admits a
 * request to that endpoint: the request identity may stem from a bearer.
 */
export function useRequestForwardAuthClient(event: IAppEvent) : Client | undefined {
    return event.store[clientSymbol] as Client | undefined;
}

export function setRequestForwardAuthClient(event: IAppEvent, client: Client) : void {
    event.store[clientSymbol] = client;
}

/**
 * Why the branch proved no client. It is kept for the endpoint to log, since a
 * request the rate limiter answers must not write a line.
 */
export function useRequestForwardAuthRefusal(event: IAppEvent) : string | undefined {
    return event.store[refusalSymbol] as string | undefined;
}

export function setRequestForwardAuthRefusal(event: IAppEvent, reason: string) : void {
    event.store[refusalSymbol] = reason;
}
