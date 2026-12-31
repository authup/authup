/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Grant } from '@authup/access';

export type StaticApiToken = {
    /** The secret, at least 16 characters. */
    value: string,
    /** Names the identity: two values with one name are one identity. */
    name: string,
    grants: Grant[],
    realmId?: string,
    realmName?: string,
};
