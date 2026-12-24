/*
 * Copyright (c) 2025.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

import type { Client } from '@authup/core-kit';
import type { RealmReadOptions } from '../../../entities/realm/types.ts';

export interface IClientIdentityRepository {
    findOneById(id: string): Promise<Client | null>;
    findOneByName(name: string, options?: RealmReadOptions): Promise<Client | null>;
    findOneByIdOrName(idOrName: string, options?: RealmReadOptions): Promise<Client | null>;
    findOneBy(where: Record<string, any>): Promise<Client | null>;
}
