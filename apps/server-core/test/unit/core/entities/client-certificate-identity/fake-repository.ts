/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientCertificateIdentity, TrustAnchor } from '@authup/core-kit';
import { MemoryEntityRepository } from '@repoly/memory';
import type { EntityRepositoryTransactionOptions } from 'repoly';
import type { IClientCertificateIdentityRepository } from '../../../../../src/core/entities/client-certificate-identity/types.ts';

export class FakeClientCertificateIdentityRepository extends MemoryEntityRepository<ClientCertificateIdentity>
    implements IClientCertificateIdentityRepository {
    constructor() {
        super({
            entity: 'client certificate identity',
            uniqueProperties: [['value', 'type', 'trustAnchorId']],
        });
    }

    /**
     * Anchors deleted since the request read them.
     */
    deletedTrustAnchorIds = new Set<string>();

    async lockTrustAnchor(id: string): Promise<TrustAnchor | null> {
        return this.deletedTrustAnchorIds.has(id) ? null : { id } as TrustAnchor;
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
