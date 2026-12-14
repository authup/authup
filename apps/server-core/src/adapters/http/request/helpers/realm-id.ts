/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IAppEvent } from 'routup';
import { getRequestStringParam } from './param-id.ts';

const sym = Symbol('RRealmID');

export function setRequestRealmId(event: IAppEvent, id: string): void {
    event.store[sym] = id;
}

export function getRequestRealmId(event: IAppEvent): string | undefined {
    const stored = event.store[sym] as string | undefined;

    if (stored) {
        return stored;
    }

    return getRequestStringParam(event, 'realmId');
}

export function applyRouteRealmIdToBody(event: IAppEvent, data: Record<string, any>): void {
    const routeRealmId = getRequestRealmId(event);

    if (routeRealmId) {
        data.realmId = routeRealmId;
    }
}
