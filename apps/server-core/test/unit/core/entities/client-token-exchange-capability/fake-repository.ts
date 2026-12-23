/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientTokenExchangeCapability } from '@authup/core-kit';
import { MemoryEntityRepository } from '@repoly/memory';
import type { EntityRepositoryTransactionOptions } from 'repoly';
import type { IClientTokenExchangeCapabilityRepository } from '../../../../../src/core/entities/client-token-exchange-capability/types.ts';

export class FakeClientTokenExchangeCapabilityRepository extends MemoryEntityRepository<ClientTokenExchangeCapability>
    implements IClientTokenExchangeCapabilityRepository {
    constructor() {
        super({
            entity: 'client token exchange capability',
            uniqueProperties: [['clientId', 'audience']],
        });
    }

    /**
     * What a concurrent request commits while another one is in flight.
     */
    async commit(id: string, data: Partial<ClientTokenExchangeCapability>): Promise<void> {
        await this.save({ ...data, id } as ClientTokenExchangeCapability);
    }

    transactionCalls = 0;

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
        this.transactionCalls += 1;

        await this.beforeTransaction?.();

        return super.transaction(fn, options);
    }
}
