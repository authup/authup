/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Policy } from '@authup/core-kit';
import type { IPolicyRepository } from '../../../../../src/core/entities/policy/types.ts';
import { MemoryEntityRepository } from '@repoly/memory';
import type { EntityRepositoryTransactionOptions } from 'repoly';

export class FakePolicyRepository extends MemoryEntityRepository<Policy> implements IPolicyRepository {
    constructor() {
        // a loaded row carries every column: an unset realm is null, not absent
        super({
            defaults: { realmId: null },
            scopeProperties: ['realmId'],
        });
    }

    /**
     * Like the adapter, a save replaces the options: one the entity leaves
     * out is gone.
     */
    override async save(entity: Policy): Promise<Policy> {
        if (entity.id) {
            await super.remove(entity);
        }

        return super.save(entity);
    }

    async findDescendantsTree(entity: Policy): Promise<Policy> {
        const children = this.getAll().filter((item) => item.parentId === entity.id);

        return {
            ...entity,
            children: await Promise.all(children.map((child) => this.findDescendantsTree(child))),
        } as Policy;
    }

    async findDescendants(entity: Policy): Promise<Policy[]> {
        const output: Policy[] = [];
        const queue = [entity.id];

        while (queue.length > 0) {
            const parentId = queue.shift();
            const children = this.getAll().filter((item) => item.parentId === parentId);

            output.push(...children);
            queue.push(...children.map((child) => child.id));
        }

        return output;
    }

    /**
     * References per policy id, standing in for grants, client access gates
     * and permission bindings.
     */
    uses = new Map<string, number>();

    async countUses(ids: string[]): Promise<number> {
        return ids.reduce((sum, id) => sum + (this.uses.get(id) ?? 0), 0);
    }

    transactionCalls = 0;

    /**
     * Runs as the transaction opens, before the callback's locked reads: a
     * spec commits a concurrent write here.
     */
    beforeTransaction: (() => Promise<void> | void) | undefined;

    transactionOptions: EntityRepositoryTransactionOptions | undefined;

    override async transaction<R>(
        fn: (repository: this) => Promise<R>,
        options?: EntityRepositoryTransactionOptions,
    ): Promise<R> {
        this.transactionOptions = options;
        this.transactionCalls += 1;

        await this.beforeTransaction?.();

        return super.transaction(fn, options);
    }

    // the closure table cascades: deleting a node removes its whole subtree
    async deleteFromTree(entity: Policy): Promise<void> {
        const descendants = await this.findDescendants(entity);

        for (const descendant of descendants) {
            await this.remove(descendant);
        }

        return this.remove(entity);
    }
}
