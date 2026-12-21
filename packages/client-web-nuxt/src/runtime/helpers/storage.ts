/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CookieName } from '@authup/core-http-kit';
import type { StorageSSRContext } from '../types';

/**
 * Whether the kit keeps the session where a server render reads it
 * (cookies). The configured value decides. Without one it is what this
 * response shows: a render on the server, or a page the browser hydrates.
 * A token cookie counts as well, since an application no server renders
 * never writes one, and the response a deferred render answers
 * (`render-defer`) is client-only while its session is in the cookies.
 */
export function resolveStorageSSR(context: StorageSSRContext) : boolean {
    if (typeof context.configured === 'boolean') {
        return context.configured;
    }

    return context.server ||
        context.serverRendered ||
        context.hydrating ||
        !!context.readCookie(CookieName.REFRESH_TOKEN) ||
        !!context.readCookie(CookieName.ACCESS_TOKEN);
}
