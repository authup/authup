/*
 * Copyright (c) 2025.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

import type { ClientAuthenticationHookRetry } from '@authup/core-http-kit';
import type { HTTPClientBuildOptions } from '../types.ts';
import type { Pinia } from 'pinia';

export type HTTPClientAuthenticationHookInstallOptions = HTTPClientBuildOptions & {
    pinia?: Pinia,
    isServer?: boolean,
    /**
     * What happens to a request the API refused as unauthenticated: `true`
     * or `'all'` (the default) refresh the token and send the request
     * again, `'safe'` refreshes but sends only a GET, HEAD or OPTIONS
     * request again, `false` does neither. A server render never refreshes,
     * whatever is passed here.
     */
    retry?: ClientAuthenticationHookRetry
};
