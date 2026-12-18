/*
 * Copyright (c) 2021-2021.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AttributeValue } from '../attribute/index.ts';
import type { Client } from '../client/index.ts';
import type { Path } from '../path/index.ts';
import type { Realm } from '../realm/index.ts';

export interface Role {
    id: string;

    builtIn: boolean;

    name: string;

    displayName: string | null;

    target: string | null;

    description: string | null;

    // ------------------------------------------------------------------

    clientId: Client['id'] | null;

    client: Client | null;

    // ------------------------------------------------------------------
    realmId: Realm['id'] | null;

    realm: Realm | null;

    pathId: Path['id'] | null;

    path: Path | null;

    // ------------------------------------------------------------------

    createdAt: string;

    updatedAt: string;

    // ------------------------------------------------------------------

    /**
     * Operator data: read with `fields=+attributes`, written as a map whose
     * `null` values delete their key.
     */
    attributes?: Record<string, AttributeValue>;
}
