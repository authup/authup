/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AuthupError } from '@authup/errors';
import { ensurePath } from '../../../entities/path/helpers.ts';
import type { IPathRepository } from '../../../entities/path/types.ts';
import type { PathProvisioningRelations } from '../../entities/path/index.ts';
import { ProvisioningEntityStrategyAction } from '../../strategy/index.ts';
import type { ProvisioningWritePlan } from '../types.ts';

/**
 * The id of the folder an entry is filed in, or `undefined` when it declares
 * none. `path` names a folder of the row's own realm (the global tree for a
 * global row), `globalPath` always one of the global tree. The missing chain
 * is created, so call it only on a branch that writes the row.
 */
export async function resolveRelationPath(
    repository: IPathRepository | undefined,
    relations: PathProvisioningRelations | undefined,
    realmId: string | null,
): Promise<string | undefined> {
    const path = relations?.globalPath || relations?.path;

    if (!path) {
        return undefined;
    }

    if (!repository) {
        throw new AuthupError('A folder relation needs the path repository, which is not wired here.');
    }

    const entity = await ensurePath(repository, relations?.globalPath ? null : realmId, path);

    return entity.id;
}

/**
 * Declaring the folder IS the ask, so a selective merge carries it whether
 * or not its list names `pathId` (#3632).
 */
export function carryRelationPath<E extends { pathId?: string | null }>(
    plan: ProvisioningWritePlan<E>,
    pathId: string | undefined,
): ProvisioningWritePlan<E> {
    if (!pathId || plan.action !== ProvisioningEntityStrategyAction.MERGE || !plan.keys) {
        return plan;
    }

    return { ...plan, keys: [...plan.keys, 'pathId'] };
}
