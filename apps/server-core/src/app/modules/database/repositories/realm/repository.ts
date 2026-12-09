/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Realm } from '@authup/core-kit';
import type { IQuery } from '@rapiq/core';
import { EntityType, REALM_MASTER_NAME } from '@authup/core-kit';
import { buildRecordTag } from '@rapiq/cache';
import { InternalError, ValidationError } from '@authup/errors';
import { isUUID } from '@authup/kit';
import type { Repository } from 'typeorm';
import { validateEntityJoinColumns } from 'typeorm-extension';
import { applyQuery, fetchMany } from '../query.ts';
import type { EntityRepositoryFindManyResult } from '@authup/server-kit';
import type { IRealmRepository } from '../../../../../core/index.ts';
import { ClientEntity, RealmEntity } from '../../../../../adapters/database/domains/index.ts';
import { hasUnmatchableId, translateWhereConditions } from '../helpers.ts';
import { runPathTransaction, unwindPaths } from '../path/unwind.ts';
import {
    REALM_ATTRIBUTE_STORE,
    carryAttributeStoreKeys,
    hydrateAttributeStore,
    saveWithAttributeStore,
} from '../attribute/store.ts';
import { detachRealmPolicies } from '../policy/detach.ts';
import { QueryCache } from '../../cache/module.ts';
import type { IQueryCache } from '../../cache/index.ts';

export class RealmRepositoryAdapter implements IRealmRepository {
    private readonly repository: Repository<Realm>;

    private readonly cache: IQueryCache;

    constructor(repository: Repository<Realm>, cache: IQueryCache) {
        this.repository = repository;
        this.cache = cache;
    }

    async findOneById(id: string): Promise<Realm | null> {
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

    findOneByName(name: string): Promise<Realm | null> {
        const qb = this.repository.createQueryBuilder('realm');

        qb.where('realm.name = :name', { name: name.trim().toLowerCase() });

        return qb.getOne();
    }

    async findMany(query: IQuery): Promise<EntityRepositoryFindManyResult<Realm>> {
        const qb = this.repository.createQueryBuilder('realm');

        qb.groupBy('realm.id');

        const { pagination, complete } = applyQuery(qb, query);

        const { data: entities, total } = await fetchMany(qb, complete);

        return {
            data: entities,
            meta: {
                total,
                ...pagination,
            },
        };
    }

    /**
     * A uuid-shaped key is tried as an id first and, on a miss, as a name:
     * a realm name may be shaped like a uuid. An id match wins.
     */
    async findOneByIdOrName(idOrName: string): Promise<Realm | null> {
        if (isUUID(idOrName)) {
            const entity = await this.findOneById(idOrName);

            if (entity) {
                return entity;
            }
        }

        return this.findOneByName(idOrName);
    }

    async findManyBy(where: Record<string, any>): Promise<Realm[]> {
        return this.repository.findBy(translateWhereConditions(where));
    }

    async findOneBy(where: Record<string, any>): Promise<Realm | null> {
        if (hasUnmatchableId(where)) {
            return null;
        }

        return this.repository.findOneBy(translateWhereConditions(where));
    }

    create(data: Partial<Realm>): Realm {
        return carryAttributeStoreKeys(this.repository.manager, REALM_ATTRIBUTE_STORE, this.repository.create(data), data);
    }

    merge(entity: Realm, data: Partial<Realm>): Realm {
        return carryAttributeStoreKeys(this.repository.manager, REALM_ATTRIBUTE_STORE, this.repository.merge(entity, data), data);
    }

    /**
     * The settings are written with the realm row, in its transaction; the
     * saved realm carries them afterwards. The losing side of two first
     * writes of a setting meets its unique index: a conflict.
     */
    async save(entity: Realm): Promise<Realm> {
        return saveWithAttributeStore(this.repository, REALM_ATTRIBUTE_STORE, entity, { entity: 'realm' });
    }

    /**
     * Load the settings onto realms read for a caller. Never part of the
     * cached lookups, which nearly every request runs.
     */
    async loadSettings(entities: Realm[]): Promise<void> {
        await hydrateAttributeStore(this.repository.manager, REALM_ATTRIBUTE_STORE, entities);
    }

    async remove(entity: Realm): Promise<void> {
        // the folder tree goes first: left to the database cascade, a realm
        // holding filed users or deep folders exceeds mysql's cascade limits
        await runPathTransaction(this.repository.manager, async (manager) => {
            await unwindPaths(manager, { realmId: entity.id });
            await detachRealmPolicies(manager, entity.id);
            // the clients go before the realm: a row a client owns is also a
            // row of its realm, and reached through both cascades in one
            // statement mysql deletes the client's rows and skips realm rows
            // of the same table, leaving them behind with a dangling realm_id
            await manager.getRepository(ClientEntity).delete({ realmId: entity.id });
            await manager.getRepository(RealmEntity).remove(entity);
        });
    }

    async validateJoinColumns(data: Partial<Realm>): Promise<void> {
        await validateEntityJoinColumns(data, {
            dataSource: this.repository.manager.connection,
            entityTarget: RealmEntity,
        });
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
}

/**
 * A realm adapter for an entity adapter's realm-name resolution, which reads nothing through the cache.
 */
export function createRealmNameResolver(repository: Repository<Realm>) : RealmRepositoryAdapter {
    return new RealmRepositoryAdapter(repository, new QueryCache({ dataSource: repository.manager.connection }));
}
