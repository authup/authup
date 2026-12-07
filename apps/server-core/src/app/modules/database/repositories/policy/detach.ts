/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityManager } from 'typeorm';
import { In } from 'typeorm';
import { isRowLockSupported } from 'typeorm-extension';
import {
    ClientEntity,
    ClientPermissionEntity,
    PolicyEntity,
    RolePermissionEntity,
    UserPermissionEntity,
} from '../../../../../adapters/database/domains/index.ts';

const CHUNK_SIZE = 500;

/**
 * Release the references to a realm's policies ahead of the realm's own
 * cascade. The grant and client-gate foreign keys are `RESTRICT`, which
 * mysql checks row by row inside the cascade, so a realm policy still
 * referenced when its turn comes refuses the whole realm delete.
 *
 * A grant naming one of these policies is deleted (a grant losing its
 * narrowing policy must never outlive it), a client gate is cleared only on
 * the realm's own clients, which the cascade removes next. It needs the
 * caller's transaction, since a cleared gate must not survive a failed
 * delete; better-sqlite3 resolves the cascade in one statement and runs
 * without one, so nothing happens there.
 */
export async function detachRealmPolicies(manager: EntityManager, realmId: string): Promise<void> {
    if (!isRowLockSupported(manager)) {
        return;
    }

    const policies = await manager.getRepository(PolicyEntity).find({
        select: { id: true },
        where: { realmId },
    });

    const ids = policies.map((policy) => policy.id);

    for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
        const part = In(ids.slice(i, i + CHUNK_SIZE));

        await manager.getRepository(RolePermissionEntity).delete({ policyId: part });
        await manager.getRepository(UserPermissionEntity).delete({ policyId: part });
        await manager.getRepository(ClientPermissionEntity).delete({ policyId: part });
        await manager.getRepository(ClientEntity).update({ realmId, accessPolicyId: part }, { accessPolicyId: null });
    }
}
