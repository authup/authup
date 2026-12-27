/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Realm } from '@authup/core-kit';
import { EntityType, REALM_MASTER_NAME } from '@authup/core-kit';
import { buildRecordTag } from '@rapiq/cache';
import { InternalError, ValidationError } from '@authup/errors';
import { isUUID } from '@authup/kit';
import type { EntityManager, Repository } from 'typeorm';
import { hydrateAttributeStore } from '@repoly/typeorm';
import type { EntityRepositoryChunkOptions, EntityRepositoryLockMode, EntityRepositoryLookupOptions } from 'repoly';
import type { IRealmRepository } from '../../../../../core/index.ts';
import { ClientEntity, RealmEntity } from '../../../../../adapters/database/domains/index.ts';
import { EntityRepositoryAdapter } from '../entity/index.ts';
import { runPathTransaction, unwindPaths } from '../path/unwind.ts';
import { REALM_ATTRIBUTE_STORE } from '../attribute/store.ts';
import { detachRealmPolicies } from '../policy/detach.ts';
import { QueryCache } from '../../cache/module.ts';
import type { IQueryCache } from '../../cache/index.ts';

export class RealmRepositoryAdapter extends EntityRepositoryAdapter<Realm> implements IRealmRepository {
    private readonly cache: IQueryCache;

    constructor(repository: Repository<Realm>, cache: IQueryCache) {
        super(repository, {
            alias: 'realm',
            target: RealmEntity,
            entity: 'realm',
            attributes: REALM_ATTRIBUTE_STORE,
        });

        this.cache = cache;
    }

    override async findOneById(id: string): Promise<Realm | null> {
        if (!isUUID(id)) {
            return null;
        }

        // a uuid compares case-insensitively on the server dialects, so one key serves every spelling
        const key = id.toLowerCase();

        return this.cache.remember(
            `realm/${key}`,
            () => [buildRecordTag(EntityType.REALM, key)],
            () => this.repository.createQueryBuilder('realm')
                .where('realm.id = :id', { id: key })
                .getOne(),
            { manager: this.repository.manager },
        );
    }

    override async findOneByName(name: string, options?: EntityRepositoryLookupOptions): Promise<Realm | null> {
        return super.findOneByName(name.trim().toLowerCase(), options);
    }

    /**
     * A uuid-shaped key is tried as an id first and, on a miss, as a name:
     * a realm name may be shaped like a uuid. An id match wins.
     */

    /**
     * The settings are written with the realm row, in its transaction; the
     * saved realm carries them afterwards. The losing side of two first
     * writes of a setting meets its unique index: a conflict.
     */

    /** No lookup carries the settings, see `loadSettings`. */
    protected override async hydrateKeys(): Promise<void> {
        // left out on purpose
    }

    /**
     * Load the settings onto realms read for a caller. Never part of the
     * cached lookups, which nearly every request runs.
     */
    async loadSettings(entities: Realm[]): Promise<void> {
        await hydrateAttributeStore(this.repository.manager, REALM_ATTRIBUTE_STORE, entities);
    }

    override async remove(entity: Realm): Promise<void> {
        await this.removeMany([entity]);
    }

    /** One transaction, retried on a lock conflict (see `runPathTransaction`). */
    override async removeMany(entities: Realm[], options?: EntityRepositoryChunkOptions): Promise<void> {
        await runPathTransaction(
            this.repository.manager,
            (manager) => this.withManager(manager, 'none').removeBound(entities, options),
        );
    }

    private async removeBound(entities: Realm[], options?: EntityRepositoryChunkOptions): Promise<void> {
        await super.removeMany(entities, options);
    }

    protected override async beforeRemove(entity: Realm, manager: EntityManager): Promise<void> {
        // the folder tree goes first: left to the database cascade, a realm
        // holding filed users or deep folders exceeds mysql's cascade limits
        await unwindPaths(manager, { realmId: entity.id });
        await detachRealmPolicies(manager, entity.id);
        // the clients go before the realm: a row a client owns is also a
        // row of its realm, and reached through both cascades in one
        // statement mysql deletes the client's rows and skips realm rows
        // of the same table, leaving them behind with a dangling realm_id
        await manager.getRepository(ClientEntity).delete({ realmId: entity.id });
    }

    async resolveId(key: string): Promise<string | null> {
        const entity = await this.findOneByIdOrName(key);

        if (entity) {
            return entity.id;
        }

        return isUUID(key) ? key : null;
    }

    async resolve(id: string | undefined, withFallback: true): Promise<Realm>;

    async resolve(id: string | undefined, withFallback?: boolean): Promise<Realm | null>;

    async resolve(id: string | undefined, withFallback?: boolean): Promise<Realm | null> {
        let entity: Realm | null = null;

        if (id) {
            entity = await this.findOneByIdOrName(id);
        }

        if (!entity && withFallback) {
            entity = await this.findOneBy({ name: REALM_MASTER_NAME });

            if (!entity) {
                throw new InternalError('The master realm could not be resolved.');
            }
        }

        return entity;
    }

    async resolveOrFail(key: string): Promise<Realm> {
        const entity = await this.resolve(key);

        if (!entity) {
            throw new ValidationError(`The realmId '${key}' does not reference an existing realm.`);
        }

        return entity;
    }

    override withManager(
        manager: EntityManager,
        lock: EntityRepositoryLockMode = this.options.lock ?? 'none',
    ): this {
        const instance = new RealmRepositoryAdapter(manager.getRepository(RealmEntity), this.cache) as this;

        instance.options = { ...this.options, lock };

        return instance;
    }
}

/**
 * A realm adapter for an entity adapter's realm-name resolution, which reads nothing through the cache.
 */
export function createRealmNameResolver(repository: Repository<Realm>) : RealmRepositoryAdapter {
    return new RealmRepositoryAdapter(repository, new QueryCache({ dataSource: repository.manager.connection }));
}
