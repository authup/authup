/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Path, Realm } from '@authup/core-kit';
import type { EntityRepositoryChunkOptions, EntityRepositoryLockMode, EntityRepositoryTransactionOptions } from 'repoly';
import type { EntityManager, Repository } from 'typeorm';
import type { IPathRepository } from '../../../../../core/index.ts';
import { isRowLockSupported } from 'typeorm-extension';
import { PathEntity, RealmEntity } from '../../../../../adapters/database/domains/index.ts';
import { EntityRepositoryAdapter } from '../entity/index.ts';
import { createRealmNameResolver } from '../realm/repository.ts';
import { buildPathRealmCondition, runPathTransaction, unwindPaths } from './unwind.ts';

export type PathRepositoryAdapterContext = {
    repository: Repository<Path>,
    realmRepository: Repository<Realm>,
};

export class PathRepositoryAdapter extends EntityRepositoryAdapter<Path> implements IPathRepository {
    constructor(ctx: PathRepositoryAdapterContext) {
        super(ctx.repository, {
            alias: 'path',
            target: PathEntity,
            entity: 'path',
            // the per-row realm gate reads `realmId` (issue #3574)
            realmRepository: createRealmNameResolver(ctx.realmRepository),
            // a folder is addressed by its FULL path, never by the single
            // segment `name`: the name repeats across the tree while the
            // path is unique per realm and among the global folders
            nameProperty: 'path',
        });
    }

    /**
     * ponytail: the whole subtree is loaded with no `take`, and the caller
     * writes one row per descendant. The folder table is the small one
     * (`PATH_MAX_DEPTH` bounds the depth, nothing bounds the breadth), so a
     * page size here would only buy a half-rewritten subtree across pages.
     */
    async findDescendants(entity: Path): Promise<Path[]> {
        const prefix = `${entity.path}/`;

        const qb = this.repository.createQueryBuilder('path')
            .where(...buildPathRealmCondition(entity.realmId))
            .andWhere('path.path LIKE :prefix', { prefix: `${prefix}%` });

        if (this.options.lock && this.options.lock !== 'none') {
            qb.setLock('pessimistic_write');
        }

        const entities = await qb.getMany();

        // `_` is a single-character LIKE wildcard AND a legal path character
        // ([a-z0-9-_.]), so the statement above over-matches: a rename of
        // `sales_eu` would otherwise pick up a sibling `salesxeu`'s subtree and
        // rewrite it. The LIKE stays as the index-friendly pre-filter and the
        // exact prefix decides, which needs no dialect-specific ESCAPE clause.
        return entities.filter((item) => item.path.startsWith(prefix));
    }

    override async remove(entity: Path): Promise<void> {
        await this.removeMany([entity]);
    }

    /** One transaction, retried on a lock conflict (see `runPathTransaction`). */
    override async removeMany(entities: Path[], options?: EntityRepositoryChunkOptions): Promise<void> {
        await runPathTransaction(
            this.repository.manager,
            (manager) => this.withManager(manager, 'none').removeBound(entities, options),
        );
    }

    private async removeBound(entities: Path[], options?: EntityRepositoryChunkOptions): Promise<void> {
        await super.removeMany(entities, options);
    }

    /** The folders below go first, see `unwindPaths`. */
    protected override async beforeRemove(entity: Path, manager: EntityManager): Promise<void> {
        // the path as it stands under the lock: a rename committed since
        // the caller's read would otherwise leave its subtree to the
        // database cascade
        const current = await manager.getRepository(PathEntity).findOne({
            where: { id: entity.id },
            ...(isRowLockSupported(manager) ?
                { lock: { mode: 'pessimistic_write' } } :
                {}),
        });

        if (!current) {
            return;
        }

        await unwindPaths(manager, {
            realmId: current.realmId,
            path: current.path,
            keepRoot: true,
        });
    }

    /**
     * A rename rewrites the folder and every descendant, so the writes ride one
     * transaction (none on better-sqlite3) whose reads lock: the unique key
     * catches nothing here, since two renames at different depths of one
     * chain write different paths (`marketing` and `sales/munich`) and
     * collide on no constraint, leaving a descendant under a stale prefix.
     * It is retried on a lock conflict (see `runPathTransaction`).
     */
    override async transaction<O>(
        fn: (repository: this) => Promise<O>,
        options: EntityRepositoryTransactionOptions = {},
    ): Promise<O> {
        if (!isRowLockSupported(this.dataSource)) {
            return fn(this);
        }

        const { lock = this.options.lock ?? 'none', join } = options;

        if (join === false) {
            return super.transaction(fn, options);
        }

        return runPathTransaction(this.repository.manager, (manager) => fn(this.withManager(manager, lock)));
    }

    override withManager(
        manager: EntityManager,
        lock: EntityRepositoryLockMode = this.options.lock ?? 'none',
    ): this {
        const instance = new PathRepositoryAdapter({
            repository: manager.getRepository(PathEntity),
            realmRepository: manager.getRepository(RealmEntity),
        }) as this;

        instance.options = { ...this.options, lock };

        return instance;
    }
}
