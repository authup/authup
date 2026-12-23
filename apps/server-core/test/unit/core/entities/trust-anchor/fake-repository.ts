/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { TrustAnchor } from '@authup/core-kit';
import { MemoryEntityRepository } from '@repoly/memory';
import type { EntityRepositoryTransactionOptions } from 'repoly';
import type { ITrustAnchorRepository } from '../../../../../src/core/entities/trust-anchor/types.ts';

export class FakeTrustAnchorRepository extends MemoryEntityRepository<TrustAnchor> implements ITrustAnchorRepository {
    constructor() {
        // a loaded row carries every column: a realm-bound row always has a realm
        super({
            defaults: { realmId: randomUUID() },
            entity: 'trust anchor',
            scopeProperties: ['realmId'],
            uniqueProperties: [['name', 'realmId']],
        });
    }

    /**
     * Count of the certificate identities per anchor id.
     */
    uses = new Map<string, number>();

    async countUses(id: string): Promise<number> {
        return this.uses.get(id) ?? 0;
    }

    /**
     * Runs as the transaction opens, before the callback's locked read: a
     * spec commits a concurrent write here.
     */
    beforeTransaction: (() => Promise<void> | void) | undefined;

    transactionOptions: EntityRepositoryTransactionOptions | undefined;

    override async transaction<R>(
        fn: (repository: this) => Promise<R>,
        options?: EntityRepositoryTransactionOptions,
    ): Promise<R> {
        this.transactionOptions = options;
        await this.beforeTransaction?.();

        return super.transaction(fn, options);
    }
}
