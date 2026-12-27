/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client, Realm, Role } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import type { IQuery } from '@rapiq/core';
import type { EntityRepositoryLockMode, EntityRepositoryLookupOptions } from 'repoly';
import type { Grant } from '@authup/access';
import type { EntityManager, Repository } from 'typeorm';
import type { IClientRepository, SessionOwner, SessionRevocation } from '../../../../../core/index.ts';
import { resolveLockMode } from '@repoly/typeorm';
import { loadBoundPermissions, loadBoundRoles } from '../bindings.ts';
import type { IQueryCache } from '../../cache/index.ts';
import {
    ClientEntity,
    ClientPermissionEntity,
    ClientRoleEntity,
    RealmEntity,
} from '../../../../../adapters/database/domains/index.ts';
import { EntityRepositoryAdapter } from '../entity/index.ts';
import { RealmRepositoryAdapter } from '../realm/repository.ts';
import { recordSessionRevocation } from '../session-revocation/index.ts';

export type ClientRepositoryAdapterContext = {
    repository: Repository<Client>,
    realmRepository: Repository<Realm>,
};

export class ClientRepositoryAdapter extends EntityRepositoryAdapter<Client> implements IClientRepository {
    protected cache: IQueryCache;

    constructor(
        ctx: ClientRepositoryAdapterContext,
        cache: IQueryCache,
    ) {
        super(ctx.repository, {
            alias: 'client',
            target: ClientEntity,
            entity: 'client',
            realmRepository: new RealmRepositoryAdapter(ctx.realmRepository, cache),
        });

        this.cache = cache;
    }

    async findOne(id: string, query?: IQuery, options?: EntityRepositoryLookupOptions): Promise<Client | null> {
        return this.findOneWithQuery(id, query, options);
    }

    async findOneWithSecret(where: Record<string, any>): Promise<Client | null> {
        const qb = this.repository.createQueryBuilder('client');

        Object.entries(where).forEach(([key, value]) => {
            qb.andWhere(`client.${key} = :${key}`, { [key]: value });
        });

        qb.addSelect('client.secret');

        const mode = resolveLockMode(this.options.lock ?? 'none', this.dataSource.options.type);

        if (mode) {
            qb.setLock(mode);
        }

        return qb.getOne();
    }

    async getBoundRoles(entity: string | Client): Promise<Role[]> {
        const id = typeof entity === 'string' ? entity : entity.id;

        return loadBoundRoles({
            manager: this.repository.manager,
            cache: this.cache,
            junctionTarget: ClientRoleEntity,
            schema: EntityType.CLIENT_ROLE,
            ownerColumn: 'clientId',
            ownerId: id,
        });
    }

    async getBoundPermissions(entity: string | Client): Promise<Grant[]> {
        const id = typeof entity === 'string' ? entity : entity.id;

        return loadBoundPermissions({
            manager: this.repository.manager,
            cache: this.cache,
            junctionTarget: ClientPermissionEntity,
            schema: EntityType.CLIENT_PERMISSION,
            ownerColumn: 'clientId',
            ownerId: id,
        });
    }

    async recordSessionRevocation(owner: SessionOwner, keptSessionId?: string): Promise<SessionRevocation> {
        return recordSessionRevocation(this.repository.manager, owner, keptSessionId);
    }

    override withManager(
        manager: EntityManager,
        lock: EntityRepositoryLockMode = this.options.lock ?? 'none',
    ): this {
        const instance = new ClientRepositoryAdapter({
            repository: manager.getRepository(ClientEntity),
            realmRepository: manager.getRepository(RealmEntity),
        }, this.cache) as this;

        instance.options = { ...this.options, lock };

        return instance;
    }
}
