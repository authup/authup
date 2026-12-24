/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { LdapTlsOptions } from '@authup/core-kit';

export type LdapClientOptions = {
    url: string,
    tls?: LdapTlsOptions | null,
    startTLS?: boolean,
    /**
     * Milliseconds to wait for the connection and for each reply.
     * default: 3000
     */
    timeout?: number | null,
    user?: string,
    userNameAttribute?: string,
    password?: string,
    baseDn: string
};
