/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client } from '@authup/core-kit';
import type { EntityRepositoryLookupOptions } from '@authup/server-kit';

export interface IOAuth2ClientRepository {
    /**
     * Find client with realm.
     */
    findOneByIdOrName(idOrName: string, options?: EntityRepositoryLookupOptions) : Promise<Client | null>
}
