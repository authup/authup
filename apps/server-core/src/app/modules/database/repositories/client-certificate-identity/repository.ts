/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientCertificateIdentity } from '@authup/core-kit';
import type { Repository } from 'typeorm';
import type { IClientCertificateIdentityRepository } from '../../../../../core/entities/client-certificate-identity/types.ts';
import { ClientCertificateIdentityEntity } from '../../../../../adapters/database/domains/index.ts';
import { EntityRepositoryAdapter } from '../entity/index.ts';

export class ClientCertificateIdentityRepositoryAdapter extends EntityRepositoryAdapter<ClientCertificateIdentity>
    implements IClientCertificateIdentityRepository {
    constructor(repository: Repository<ClientCertificateIdentity>) {
        super(repository, {
            alias: 'clientCertificateIdentity',
            target: ClientCertificateIdentityEntity,
            entity: 'client certificate identity',
        });
    }
}
