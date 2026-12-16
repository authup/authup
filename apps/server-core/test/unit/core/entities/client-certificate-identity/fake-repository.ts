/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientCertificateIdentity } from '@authup/core-kit';
import { EntityConflictError } from '@authup/errors';
import { FakeEntityRepository } from '@authup/server-test-kit';
import type { IClientCertificateIdentityRepository } from '../../../../../src/core/entities/client-certificate-identity/types.ts';

export class FakeClientCertificateIdentityRepository extends FakeEntityRepository<ClientCertificateIdentity>
    implements IClientCertificateIdentityRepository {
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
