/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Scope } from '@authup/core-kit';
import { MemoryEntityRepository } from '@repoly/memory';
import type { IScopeRepository } from '../../../../../src/core/entities/scope/types.ts';

export class FakeScopeRepository extends MemoryEntityRepository<Scope> implements IScopeRepository {
    constructor() {
        // a loaded row carries every column: an unset realm is null, not absent
        super({
            defaults: { realmId: null },
            scopeProperties: ['realmId'],
        });
    }
}
