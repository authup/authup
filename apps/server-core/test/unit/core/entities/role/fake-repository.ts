/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Role } from '@authup/core-kit';
import type { Grant } from '@authup/access';
import type { IRoleRepository } from '../../../../../src/core/entities/role/types.ts';
import { MemoryEntityRepository } from '@repoly/memory';

export class FakeRoleRepository extends MemoryEntityRepository<Role> implements IRoleRepository {
    constructor() {
        // a loaded row carries every column: an unset realm is null, not absent
        super({
            defaults: { realmId: null },
            scopeProperties: ['realmId'],
        });
    }

    async getBoundPermissions(_entity: string | Role): Promise<Grant[]> {
        return [];
    }

    async getBoundPermissionsForMany(_entities: (string | Role)[]): Promise<Grant[]> {
        return [];
    }
}
