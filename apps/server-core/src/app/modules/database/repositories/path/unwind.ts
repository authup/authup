/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isEntityDeadlockError } from 'repoly';
import { Brackets, In } from 'typeorm';
import type { EntityManager } from 'typeorm';
import { isDatabaseLockConflictError, isRowLockSupported, runInTransaction } from 'typeorm-extension';
import {
    ClientEntity,
    PathEntity,
    PermissionEntity,
    PolicyEntity,
    RoleEntity,
    UserEntity,
} from '../../../../../adapters/database/domains/index.ts';

/**
 * Well below the 65535 bound parameters postgres allows per statement.
 */
const CHUNK_SIZE = 500;

function chunk<T>(items: T[]) : T[][] {
    const output : T[][] = [];

    for (let i = 0; i < items.length; i += CHUNK_SIZE) {
        output.push(items.slice(i, i + CHUNK_SIZE));
    }

    return output;
}

function countSegments(path: string) : number {
    return path.split('/').length;
}

/**
 * The folders of one realm, or the global ones for `null`. Only `null` selects
 * the global folders: an unset realm id matches nothing.
 */
export function buildPathRealmCondition(realmId: string | null) : [string, Record<string, any>] {
    return realmId === null ?
        ['path.realmId IS NULL', {}] :
        ['path.realmId = :realmId', { realmId }];
}

/**
 * Remove a folder subtree (or every folder of a realm, the global folders for
 * `null`) without relying on the database cascades.
 *
 * On mysql a delete that cascades down `parent_id` and then sets `path_id`
 * NULL on the rows filed there counts every level against InnoDB's cascade
 * limits: 15 levels deep, and (from MySQL 9) 30 tables per statement. A realm
 * holding a user three folders deep already exceeded the second, so the realm
 * delete answered 500. Unfiling the occupants first and deleting the folders
 * deepest level first leaves every statement with nothing below it to cascade
 * into, on every dialect.
 *
 * `path` narrows to one folder and its descendants; without it every folder
 * of that realm is removed. The folder named by `path` is left in place when
 * `keepRoot` is set, so the caller can remove that one row through the
 * repository and keep its subscriber.
 */
export async function unwindPaths(
    manager: EntityManager,
    where: {
        realmId: string | null,
        path?: string,
        keepRoot?: boolean
    },
) : Promise<void> {
    const qb = manager.getRepository(PathEntity)
        .createQueryBuilder('path')
        .select(['path.id', 'path.path'])
        .where(...buildPathRealmCondition(where.realmId));

    if (where.path) {
        const { path } = where;

        qb.andWhere(new Brackets((sub) => {
            sub.where('path.path = :path', { path });
            sub.orWhere('path.path LIKE :prefix', { prefix: `${path}/%` });
        }));
    }

    // LIKE treats `_` as a wildcard, so the prefix match is re-checked here
    const rows = (await qb.getMany())
        .filter((row) => !where.path || row.path === where.path || row.path.startsWith(`${where.path}/`));

    if (rows.length === 0) {
        return;
    }

    const ids = rows.map((row) => row.id);

    for (const part of chunk(ids)) {
        await manager.getRepository(UserEntity).update({ pathId: In(part) }, { pathId: null });
        await manager.getRepository(ClientEntity).update({ pathId: In(part) }, { pathId: null });
        await manager.getRepository(RoleEntity).update({ pathId: In(part) }, { pathId: null });
        await manager.getRepository(PermissionEntity).update({ pathId: In(part) }, { pathId: null });
        await manager.getRepository(PolicyEntity).update({ pathId: In(part) }, { pathId: null });
    }

    const levels = new Map<number, string[]>();

    for (const row of rows) {
        if (where.keepRoot && row.path === where.path) {
            continue;
        }

        const depth = countSegments(row.path);
        const level = levels.get(depth) || [];

        level.push(row.id);
        levels.set(depth, level);
    }

    const depths = levels.keys().toArray().sort((a, b) => b - a);

    for (const depth of depths) {
        for (const part of chunk(levels.get(depth)!)) {
            await manager.getRepository(PathEntity).delete({ id: In(part) });
        }
    }
}

/**
 * A rename locks the folder, its resolved parent and its descendants, so two
 * renames at different depths of ONE chain (or a rename and a delete of the
 * same subtree) take those rows in opposite orders and the server breaks the
 * cycle by aborting one side. Measured on postgres, a parent rename raced
 * against its child's deadlocked 9 times in 24.
 *
 * The aborted transaction wrote nothing and the callback derives every write
 * from its own locked reads, so re-running it IS the recovery. Without this a
 * routine concurrent rename answers an unmapped 500.
 */
const TRANSACTION_ATTEMPTS = 3;

/**
 * Run a folder-tree write in one transaction on mysql / postgres, retried on
 * a transient lock conflict, or inside the caller's when it already holds
 * one. On better-sqlite3 the driver shares ONE query runner, so a transaction
 * would nest as a savepoint inside whatever is running on it: the callback
 * runs on the given manager instead.
 */
export async function runPathTransaction<R>(
    manager: EntityManager,
    fn: (manager: EntityManager) => Promise<R>,
) : Promise<R> {
    if (!isRowLockSupported(manager)) {
        return fn(manager);
    }

    // a manager bound to a running transaction joins it: a fresh one would
    // wait on another pooled connection for the locks the outer one holds,
    // and a retry cannot recover inside a transaction the owner must abort
    if (manager.queryRunner?.isTransactionActive) {
        return fn(manager);
    }

    let lastError: unknown;

    for (let attempt = 1; attempt <= TRANSACTION_ATTEMPTS; attempt++) {
        try {
            return await runInTransaction(manager, (transaction) => fn(transaction));
        } catch (e) {
            // a write of the repository answers a deadlock with the error of
            // repoly, a query builder with the one of the driver, and a
            // swallowed one (the audit row) is the cause of the refused commit
            if (
                !isEntityDeadlockError(e) &&
                !isDatabaseLockConflictError(e) &&
                !(Error.isError(e) && isDatabaseLockConflictError(e.cause))
            ) {
                throw e;
            }

            lastError = e;

            // the peer that won the cycle still holds its locks, and a
            // fixed delay would line both retries up again
            await new Promise((resolve) => {
                setTimeout(resolve, attempt * 10 + Math.floor(Math.random() * 10));
            });
        }
    }

    throw lastError;
}
