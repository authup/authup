/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Path } from '@authup/core-kit';
import { MemoryEntityRepository } from '@repoly/memory';
import type { FiltersBuildInput, ICondition } from '@rapiq/core';
import type { EntityRepositoryTransactionOptions } from 'repoly';
import type { IPathRepository } from '../../../../../src/core/entities/path/types.ts';

export class FakePathRepository extends MemoryEntityRepository<Path> implements IPathRepository {
    transactionCalls = 0;

    transactionOptions: EntityRepositoryTransactionOptions | undefined;

    /**
     * The read methods served, in call order, outside and inside a
     * transaction: a spec asserts that the reads a write acts on ran inside.
     */
    reads: string[] = [];

    transactionReads: string[] = [];

    /**
     * Runs as the transaction opens, before the callback's locked read: a
     * spec commits a concurrent write here.
     */
    beforeTransaction: (() => Promise<void> | void) | undefined;

    private inTransaction = false;

    constructor() {
        // a loaded row carries every column: an unset realm is null, not absent
        super({
            defaults: { realmId: null },
            // a folder is addressed by its full path, never by its last segment
            nameProperty: 'path',
            scopeProperties: ['realmId'],
        });
    }

    override async findOneById(id: string): Promise<Path | null> {
        this.recordRead('findOneById');

        return super.findOneById(id);
    }

    override async findOneBy(where: FiltersBuildInput<Path> | ICondition): Promise<Path | null> {
        this.recordRead('findOneBy');

        return super.findOneBy(where);
    }

    async findDescendants(entity: Path): Promise<Path[]> {
        this.recordRead('findDescendants');

        const prefix = `${entity.path}/`;

        return this.getAll().filter((item) => item.realmId === entity.realmId &&
            item.path.startsWith(prefix));
    }

    override async transaction<R>(
        fn: (repository: this) => Promise<R>,
        options?: EntityRepositoryTransactionOptions,
    ): Promise<R> {
        // a bulk write inside a transaction joins it
        if (this.inTransaction) {
            return super.transaction(fn, options);
        }

        this.transactionCalls += 1;
        this.transactionOptions = options;

        await this.beforeTransaction?.();

        return super.transaction(async (repository) => {
            this.inTransaction = true;

            try {
                return await fn(repository);
            } finally {
                this.inTransaction = false;
            }
        }, options);
    }

    private recordRead(name: string): void {
        (this.inTransaction ? this.transactionReads : this.reads).push(name);
    }
}
