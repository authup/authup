/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IApp } from 'routup';
import { defineCoreHandler } from 'routup';
import { isForwardAuthPath } from './authorization/index.ts';

const METHODS = ['GET', 'HEAD'];

/**
 * A proxy may check a request with that request's own method, and an OPTIONS
 * request is answered 2xx by the CORS middleware or the router without
 * reaching the controller. Mounted ahead of both.
 */
export function registerForwardAuthMethodMiddleware(router: IApp) {
    router.use(defineCoreHandler((event) => {
        if (isForwardAuthPath(event.path) && !METHODS.includes(event.method)) {
            return new Response(null, {
                status: 405,
                headers: { allow: METHODS.join(', ') },
            });
        }

        return event.next();
    }));
}
