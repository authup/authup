/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TypeormEntityRepositoryOptions } from '@repoly/typeorm';
import type { IRealmRepository } from '../../../../../core/index.ts';

export type EntityRepositoryAdapterOptions = Omit<TypeormEntityRepositoryOptions, 'query' | 'scopeProperties'> & {
    /**
     * Resolves the realm key (id or name) a lookup by name is scoped to.
     * Without it the entity takes no realm scope.
     */
    realmRepository?: Pick<IRealmRepository, 'resolveId'>,
};
