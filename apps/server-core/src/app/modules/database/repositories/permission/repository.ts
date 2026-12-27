/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Permission, Realm } from '@authup/core-kit';
import type { EntityRepositoryLockMode } from 'repoly';
import type { EntityManager, Repository } from 'typeorm';
import type { IPermissionRepository } from '../../../../../core/index.ts';
import { PermissionEntity, RealmEntity } from '../../../../../adapters/database/domains/index.ts';
import { EntityRepositoryAdapter } from '../entity/index.ts';
import { createRealmNameResolver } from '../realm/repository.ts';

export type PermissionRepositoryAdapterContext = {
    repository: Repository<Permission>,
    realmRepository: Repository<Realm>,
};

export class PermissionRepositoryAdapter extends EntityRepositoryAdapter<Permission> implements IPermissionRepository {
    constructor(ctx: PermissionRepositoryAdapterContext) {
        super(ctx.repository, {
            alias: 'permission',
            target: PermissionEntity,
            entity: 'permission',
            // the per-row gate reads `realmId` (issue #3574) and the owning client (#3907)
            realmRepository: createRealmNameResolver(ctx.realmRepository),
        });
    }

    override withManager(
        manager: EntityManager,
        lock: EntityRepositoryLockMode = this.options.lock ?? 'none',
    ): this {
        const instance = new PermissionRepositoryAdapter({
            repository: manager.getRepository(PermissionEntity),
            realmRepository: manager.getRepository(RealmEntity),
        }) as this;

        instance.options = { ...this.options, lock };

        return instance;
    }
}
