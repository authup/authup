/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientCertificateIdentity, TrustAnchor } from '@authup/core-kit';
import type { Repository } from 'typeorm';
import { isRowLockSupported } from 'typeorm-extension';
import type { IClientCertificateIdentityRepository } from '../../../../../core/entities/client-certificate-identity/types.ts';
import { ClientCertificateIdentityEntity } from '../../../../../adapters/database/domains/index.ts';
import { EntityRepositoryAdapter } from '../entity/index.ts';
import { TrustAnchorRepositoryAdapter } from '../trust-anchor/repository.ts';

export class ClientCertificateIdentityRepositoryAdapter extends EntityRepositoryAdapter<ClientCertificateIdentity>
    implements IClientCertificateIdentityRepository {
    constructor(repository: Repository<ClientCertificateIdentity>) {
        super(repository, {
            alias: 'clientCertificateIdentity',
            target: ClientCertificateIdentityEntity,
            entity: 'client certificate identity',
        });
    }

    async lockTrustAnchor(id: string): Promise<TrustAnchor | null> {
        const { manager } = this.repository;

        return new TrustAnchorRepositoryAdapter(manager, { lockRows: isRowLockSupported(manager.connection) })
            .findOneBy({ id });
    }

    async transaction<R>(fn: (repository: IClientCertificateIdentityRepository) => Promise<R>): Promise<R> {
        const dataSource = this.repository.manager.connection;

        if (!isRowLockSupported(dataSource)) {
            return fn(this);
        }

        return dataSource.transaction((manager) => fn(
            new ClientCertificateIdentityRepositoryAdapter(manager.getRepository(ClientCertificateIdentityEntity)),
        ));
    }
}
