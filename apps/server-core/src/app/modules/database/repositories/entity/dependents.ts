/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityManager, EntityTarget, ObjectLiteral } from 'typeorm';
import type { EntityDependentsRemoveOptions } from 'typeorm-extension';
import { removeEntityDependents } from 'typeorm-extension';
import { EntitySubscriber } from '../../../../../adapters/database/subscriber/index.ts';

/**
 * Remove, through typeorm, every row a database cascade would remove with the
 * row `id` of `target`, so each removal is audited and published. Only the
 * entities an authup subscriber observes are walked: typeorm-extension's
 * default also counts the cache invalidation subscriber, which listens to
 * every entity, and would walk sessions, session tokens and authenticators
 * too. The chunks ride the transaction of the caller, so a failed delete
 * keeps them. Without one (a policy tree on better-sqlite3) each commits on
 * its own, and a repeat finishes the delete. The caller removes the parent
 * last.
 */
export async function removeAuditedEntityDependents(
    manager: EntityManager,
    target: EntityTarget<ObjectLiteral>,
    id: string,
    options: Pick<EntityDependentsRemoveOptions, 'chunkSize'> = {},
) : Promise<void> {
    const audited = new Set<unknown>();

    for (const subscriber of manager.connection.subscribers) {
        if (subscriber instanceof EntitySubscriber) {
            audited.add(subscriber.listenTo());
        }
    }

    await removeEntityDependents(manager, target, id, {
        ...options,
        filter: (metadata) => audited.has(metadata.target),
        transaction: manager.queryRunner?.isTransactionActive ? 'caller' : 'chunk',
    });
}
