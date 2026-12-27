/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Realm, Scope } from '@authup/core-kit';
import type { EntityRepositoryLockMode } from 'repoly';
import type { EntityManager, Repository } from 'typeorm';
import type { IScopeRepository } from '../../../../../core/index.ts';
import { RealmEntity, ScopeEntity } from '../../../../../adapters/database/domains/index.ts';
import { EntityRepositoryAdapter } from '../entity/index.ts';
import { createRealmNameResolver } from '../realm/repository.ts';

export type ScopeRepositoryAdapterContext = {
    repository: Repository<Scope>,
    realmRepository: Repository<Realm>,
};

export class ScopeRepositoryAdapter extends EntityRepositoryAdapter<Scope> implements IScopeRepository {
    constructor(ctx: ScopeRepositoryAdapterContext) {
        super(ctx.repository, {
            alias: 'scope',
            target: ScopeEntity,
            entity: 'scope',
            // the per-row realm gate reads `realmId` (issue #3574)
            realmRepository: createRealmNameResolver(ctx.realmRepository),
        });
    }

    override withManager(
        manager: EntityManager,
        lock: EntityRepositoryLockMode = this.options.lock ?? 'none',
    ): this {
        const instance = new ScopeRepositoryAdapter({
            repository: manager.getRepository(ScopeEntity),
            realmRepository: manager.getRepository(RealmEntity),
        }) as this;

        instance.options = { ...this.options, lock };

        return instance;
    }
}
