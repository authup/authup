/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CLIENT_ADMIN_CONSOLE_NAME } from '@authup/core-kit';
import { resolveConsoleRuntimeConfig } from '@authup/client-web-kit';
import type { AdminConsoleConfigInput } from './types.ts';

export type AdminConsoleConfig = {
    apiUrl: string,
    accountConsoleUrl: string,
    basePath: string,
    clientId: string,
    /**
     * Path the kit store scopes its cookies to. The authup surfaces on an
     * origin share one session, so the scope is the sub-path authup is served
     * under, derived from a same-origin `apiUrl` (`resolveCookiePath` in the kit).
     */
    cookiePath: string,
    cookieSession: boolean,
    enabled: boolean,
};

declare global {
    interface Window {
        __AUTHUP__?: AdminConsoleConfigInput;
    }
}

/**
 * The mount server-core serves the console under. The API-prefix derivation
 * strips this whole two-segment suffix: a base path ending in `/admin` alone
 * is a foreign layout, and stripping one segment of it would derive
 * `<origin>/console` as the API.
 */
const BASE_PATH_DEFAULT = '/console/admin';

/**
 * Resolve the runtime configuration.
 *
 * The serving side injects `window.__AUTHUP__` by replacing the
 * `<!--admin-config-->` marker in index.html (server-core does this per
 * request; a standalone host can inject its own script or rely on the
 * defaults). Everything degrades to same-origin derivation:
 * with a base path of `<prefix>/console/admin`, the API URL defaults to
 * `<origin><prefix>`.
 */
export function resolveAdminConsoleConfig(
    input?: AdminConsoleConfigInput,
    location?: { origin: string },
) : AdminConsoleConfig {
    const injected = input ??
        (typeof window !== 'undefined' ? window.__AUTHUP__ : undefined) ??
        {};

    const origin = location?.origin ??
        (typeof window !== 'undefined' ? window.location.origin : '');

    const runtime = resolveConsoleRuntimeConfig({
        apiUrl: injected.apiUrl,
        basePath: injected.basePath,
        basePathDefault: BASE_PATH_DEFAULT,
        cookieSession: injected.cookieSession,
        origin,
    });

    return {
        ...runtime,
        // The default segment is where server-core's own derivation puts it,
        // so a standalone host and an older server keep today's link.
        accountConsoleUrl: (injected.accountConsoleUrl || `${runtime.apiUrl}/console/account`)
            .replace(/\/+$/, ''),
        clientId: injected.clientId || CLIENT_ADMIN_CONSOLE_NAME,
        enabled: injected.features?.adminConsole !== false,
    };
}
