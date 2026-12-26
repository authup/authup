/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { getURLBasePath } from '@authup/kit';

/**
 * Read from the parsed URL rather than the raw string: `publicUrl` is
 * validated but never canonicalized, so a configured `HTTPS://...` would
 * leave a prefix test false and silently drop the `Secure` flag.
 */
export function isSecureBaseURL(baseURL: string) : boolean {
    try {
        return new URL(baseURL).protocol === 'https:';
    } catch {
        return false;
    }
}

/**
 * Whether a cookie may carry the `__Host-` prefix, which a browser only
 * accepts from that host itself, `Secure`, at `Path=/` and without a
 * `Domain`: https, served at the root of the host.
 */
export function isHostCookieSupported(baseURL: string) : boolean {
    return isSecureBaseURL(baseURL) && !getURLBasePath(baseURL);
}
