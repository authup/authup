/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TrustAnchor } from '@authup/core-kit';
import type { EntityRepositoryLockMode } from 'repoly';
import type { DataSource, EntityManager, Repository } from 'typeorm';
import { ClientCertificateIdentityEntity, RealmEntity, TrustAnchorEntity } from '../../../../../adapters/database/index.ts';
import type { ITrustAnchorRepository } from '../../../../../core/index.ts';
import { EntityRepositoryAdapter } from '../entity/index.ts';
import { createRealmNameResolver } from '../realm/repository.ts';

export class TrustAnchorRepositoryAdapter extends EntityRepositoryAdapter<TrustAnchor> implements ITrustAnchorRepository {
    constructor(dataSource: DataSource | EntityManager) {
        super(dataSource.getRepository(TrustAnchorEntity) as unknown as Repository<TrustAnchor>, {
            alias: 'trustAnchor',
            target: TrustAnchorEntity,
            entity: 'trust anchor',
            realmRepository: createRealmNameResolver(dataSource.getRepository(RealmEntity)),
        });
    }

    async countUses(id: string): Promise<number> {
        return this.repository.manager
            .getRepository(ClientCertificateIdentityEntity)
            .countBy({ trustAnchorId: id });
    }

    override withManager(
        manager: EntityManager,
        lock: EntityRepositoryLockMode = this.options.lock ?? 'none',
    ): this {
        const instance = new TrustAnchorRepositoryAdapter(manager) as this;

        instance.options = { ...this.options, lock };

        return instance;
    }
}
