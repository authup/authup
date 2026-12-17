/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientCertificateIdentity, TrustAnchor } from '@authup/core-kit';
import { EntityConflictError } from '@authup/errors';
import { FakeEntityRepository } from '@authup/server-test-kit';
import type { IClientCertificateIdentityRepository } from '../../../../../src/core/entities/client-certificate-identity/types.ts';

export class FakeClientCertificateIdentityRepository extends FakeEntityRepository<ClientCertificateIdentity>
    implements IClientCertificateIdentityRepository {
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

    async transaction<R>(fn: (repository: IClientCertificateIdentityRepository) => Promise<R>): Promise<R> {
        this.transactionCalls += 1;

        await this.beforeTransaction?.();

        return fn(this);
    }

    override async checkUniqueness(data: Partial<ClientCertificateIdentity>): Promise<void> {
        const match = await this.findOneBy({
            value: data.value,
            type: data.type,
            trustAnchorId: data.trustAnchorId,
        });

        if (match) {
            throw new EntityConflictError({ entity: 'client certificate identity' });
        }
    }
}
