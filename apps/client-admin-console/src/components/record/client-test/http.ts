/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IClient } from '@authup/core-http-kit';
import { Client } from '@authup/core-http-kit';

/**
 * A client of its own for the calls a test makes with its tokens: the
 * console's client renews the admin's session on a 401 and retries with
 * the admin's token, which would answer for the wrong identity.
 */
export function createTestHTTPClient(baseURL: string) : IClient {
    return new Client({ baseURL });
}
