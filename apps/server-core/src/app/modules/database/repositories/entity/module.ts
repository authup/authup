/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityRepositoryLookupOptions, EntityRepositoryTransactionOptions } from 'repoly';
import type { EntityManager, ObjectLiteral, Repository } from 'typeorm';
import { TypeormEntityRepository } from '@repoly/typeorm';
import { isRowLockSupported } from 'typeorm-extension';
import type { IRealmRepository } from '../../../../../core/index.ts';
import { buildQueryOptions } from '../query.ts';
import { removeAuditedEntityDependents } from './dependents.ts';
import type { EntityRepositoryAdapterOptions } from './types.ts';

/**
 * The repoly repository of an authup entity: its rapiq schema serves the
 * query, the `realmId` of a lookup scope is a realm key, and a removal takes
 * the audited dependents of the row with it. A lookup options object whose
 * `realmId` names no realm matches nothing (fail closed).
 */
export abstract class EntityRepositoryAdapter<
    T extends ObjectLiteral,
    R extends Repository<T> = Repository<T>,
> extends TypeormEntityRepository<T, R> {
    protected readonly realmRepository?: Pick<IRealmRepository, 'resolveId'>;

    protected constructor(repository: R, options: EntityRepositoryAdapterOptions) {
        const { realmRepository, ...rest } = options;

        super(repository, {
            ...rest,
            query: buildQueryOptions(options.target),
            scopeProperties: realmRepository ? ['realmId'] : [],
        });

        this.realmRepository = realmRepository;
    }

    /**
     * better-sqlite3 has no row lock: the callback gets a repository without
     * one there, since a bespoke read asks `options.lock` before `setLock`.
     */
    override async transaction<O>(
        fn: (repository: this) => Promise<O>,
        options: EntityRepositoryTransactionOptions = {},
    ): Promise<O> {
        return super.transaction(fn, isRowLockSupported(this.dataSource) ?
            options :
            { ...options, lock: 'none' });
    }

    protected override async resolveLookupOptions(
        options?: EntityRepositoryLookupOptions,
    ): Promise<EntityRepositoryLookupOptions | undefined> {
        const key = options?.scope?.realmId;

        if (typeof key !== 'string' || !this.realmRepository) {
            return options;
        }

        const realmId = await this.realmRepository.resolveId(key);

        return { ...options, scope: { ...options?.scope, realmId: realmId ?? undefined } };
    }

    /**
     * The rows the database would cascade to go first, through typeorm, so
     * each of them is audited (see `removeAuditedEntityDependents`). In the
     * transaction of the removal: a refused one brings them back.
     */
    protected override async beforeRemove(entity: T, manager: EntityManager): Promise<void> {
        if (typeof entity.id === 'string') {
            await removeAuditedEntityDependents(manager, this.options.target, entity.id);
        }
    }
}
