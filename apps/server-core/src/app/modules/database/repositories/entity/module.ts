/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { hasOwnProperty, isUUID } from '@authup/kit';
import { EntityConflictError } from '@authup/errors';
import type { IQuery } from '@rapiq/core';
import type { EntityRepositoryFindManyResult, IEntityRepository } from '@authup/server-kit';
import type {
    DeepPartial,
    ObjectLiteral,
    Repository,
    SelectQueryBuilder,
} from 'typeorm';
import type { TypeormKeyValueTable } from '@rapiq/adapter-typeorm';
import {
    isDatabaseUniqueViolationError,
    isEntityUnique,
    validateEntityJoinColumns,
} from 'typeorm-extension';
import {
    applyJunctionRealmScopeSelect,
    hasUnmatchableId,
    translateWhereConditions,
} from '../helpers.ts';
import { applyQuery, fetchMany, fetchOne } from '../query.ts';
import {
    buildAttributeKeyValueTables,
    getAttributeStoreKeys,
    hydrateAttributeStore,
    saveWithAttributeStore,
} from '../attribute/store.ts';
import type { EntityRepositoryAdapterOptions } from './types.ts';

/**
 * The TypeORM implementation of the entity repository port, configured per
 * entity. An adapter extends it with its options and adds only what is
 * bespoke to its entity.
 *
 * Reads that answer a caller (`findMany`, `findOneById`, `findOneByName`)
 * run `extendMany` / `extendOne`; `findOneBy` and `findManyBy` never do,
 * since a write loads through them and must not carry the extension back
 * into the save (the extra-attribute read/write rule).
 */
export abstract class EntityRepositoryAdapter<
    T extends ObjectLiteral,
    R extends Repository<T> = Repository<T>,
> implements IEntityRepository<T> {
    protected readonly repository: R;

    protected readonly options: EntityRepositoryAdapterOptions;

    protected readonly keyValueTables : TypeormKeyValueTable<any>[] | undefined;

    protected constructor(repository: R, options: EntityRepositoryAdapterOptions) {
        this.repository = repository;
        this.options = options;
        this.keyValueTables = options.attributes ?
            buildAttributeKeyValueTables(options.attributes) :
            undefined;
    }

    async findMany(query: IQuery): Promise<EntityRepositoryFindManyResult<T>> {
        const { alias } = this.options;

        const qb = this.repository.createQueryBuilder(alias);

        qb.groupBy(`${alias}.id`);

        this.applyScope(qb);

        const { pagination, hydrate } = applyQuery(qb, query, { keyValueTables: this.keyValueTables });

        this.applyRealmScopeSelect(qb);

        const { data, total } = await fetchMany(qb, query, hydrate);

        await this.hydrateKeyValues(data);

        await this.extendMany(data);

        return {
            data,
            meta: {
                total,
                ...pagination,
            },
        };
    }

    async findOneById(id: string): Promise<T | null> {
        const entity = await this.findOneBy({ id });

        if (entity) {
            await this.hydrateKeyValues([entity], { attributes: true });
            await this.extendOne(entity);
        }

        return entity;
    }

    async findOneByName(name: string, realmKey?: string): Promise<T | null> {
        if (!this.options.realmRepository) {
            return null;
        }

        const qb = await this.createNameQueryBuilder(name, realmKey);

        if (!qb) {
            return null;
        }

        const entity = await qb.getOne();

        if (entity) {
            await this.hydrateKeyValues([entity], { attributes: true });
            await this.extendOne(entity);
        }

        return entity;
    }

    async findOneByIdOrName(idOrName: string, realmKey?: string): Promise<T | null> {
        if (!this.options.realmRepository) {
            return this.findOneById(idOrName);
        }

        if (isUUID(idOrName)) {
            const entity = await this.findOneById(idOrName);

            if (entity) {
                return entity;
            }
        }

        return this.findOneByName(idOrName, realmKey);
    }

    async findManyBy(where: Record<string, any>): Promise<T[]> {
        return this.repository.findBy(translateWhereConditions(where));
    }

    async findOneBy(where: Record<string, any>): Promise<T | null> {
        if (hasUnmatchableId(where)) {
            return null;
        }

        return this.repository.findOne({
            where: translateWhereConditions(where),
            ...(this.options.lockRows ? { lock: { mode: 'pessimistic_write' } } : {}),
        });
    }

    create(data: Partial<T>): T {
        return this.carryAttributeStore(this.repository.create(data as DeepPartial<T>), data);
    }

    merge(entity: T, data: Partial<T>): T {
        return this.carryAttributeStore(this.repository.merge(entity, data as DeepPartial<T>), data);
    }

    /**
     * typeorm's `create` and `merge` copy columns only: the attribute
     * store's keys ride along to `save` here.
     */
    protected carryAttributeStore(entity: T, data: Partial<T>): T {
        if (this.options.attributes) {
            for (const key of getAttributeStoreKeys(this.options.attributes)) {
                if (hasOwnProperty(data, key)) {
                    (entity as Record<string, unknown>)[key] = (data as Record<string, unknown>)[key];
                }
            }
        }

        return entity;
    }

    /**
     * With an attribute store, the parent row and its attribute rows are
     * written in one transaction (`saveWithAttributeStore`).
     */
    async save(entity: T): Promise<T> {
        const store = this.options.attributes;

        if (!store) {
            return this.persist(() => this.repository.save(entity));
        }

        return this.persist(() => saveWithAttributeStore(this.repository, this.options.alias, store, entity));
    }

    async remove(entity: T): Promise<void> {
        await this.repository.remove(entity);
    }

    async validateJoinColumns(data: Partial<T>): Promise<void> {
        await validateEntityJoinColumns(data, {
            dataSource: this.repository.manager.connection,
            entityTarget: this.options.target,
        });
    }

    async checkUniqueness(data: Partial<T>, existing?: T): Promise<void> {
        const isUnique = await isEntityUnique({
            dataSource: this.repository.manager.connection,
            entityTarget: this.options.target,
            entity: data,
            entityExisting: existing,
        });

        if (!isUnique) {
            throw new EntityConflictError({ entity: this.options.entity });
        }
    }

    /**
     * A single read by id or name that also applies a decoded query
     * (fields, relations) to the row.
     */
    protected async findOneWithQuery(idOrName: string, query?: IQuery, realmKey?: string): Promise<T | null> {
        const { alias } = this.options;

        if (isUUID(idOrName)) {
            const qb = this.repository.createQueryBuilder(alias);

            qb.where(`${alias}.id = :id`, { id: idOrName });
            this.applyScope(qb);

            const entity = await this.fetchOneWithQuery(qb, query);

            // a name may be shaped like a uuid: only an id no row has falls
            // back to it, since the query may filter an existing row away
            if (entity || !this.options.realmRepository || await this.findOneBy({ id: idOrName })) {
                return entity;
            }
        }

        const qb = await this.createNameQueryBuilder(idOrName, realmKey);

        if (!qb) {
            return null;
        }

        return this.fetchOneWithQuery(qb, query);
    }

    private async fetchOneWithQuery(qb: SelectQueryBuilder<T>, query?: IQuery): Promise<T | null> {
        const { hydrate } = applyQuery(qb, query, { keyValueTables: this.keyValueTables });

        // the record read is checked per row as well, and `id` tells the
        // caller whether the row is its own (issue #3667)
        this.applyRealmScopeSelect(qb, ['id']);

        const entity = await fetchOne(qb, query, hydrate);

        if (entity) {
            await this.hydrateKeyValues([entity]);
        }

        if (entity) {
            await this.extendOne(entity);
        }

        return entity;
    }

    /**
     * Force-select the columns the per-row realm gate reads: a `fields=`
     * projection that strips them would neutral-pass it (#3574, #3594).
     */
    protected applyRealmScopeSelect(qb: SelectQueryBuilder<T>, extraColumns: string[] = []): void {
        const { alias, realmScope } = this.options;

        if (!realmScope) {
            return;
        }

        applyJunctionRealmScopeSelect(
            qb,
            alias,
            realmScope.column ?? 'realmId',
            [...(realmScope.extraColumns ?? []), ...extraColumns],
        );
    }

    /**
     * Undefined when the realm key resolves to no realm: a name lookup
     * scoped to a realm that does not exist matches nothing (fail closed).
     */
    protected async createNameQueryBuilder(name: string, realmKey?: string): Promise<SelectQueryBuilder<T> | undefined> {
        const {
            alias,
            nameColumn = 'name',
            realmRepository,
        } = this.options;

        const qb = this.repository.createQueryBuilder(alias);

        qb.where(`${alias}.${nameColumn} = :name`, { name });

        if (realmKey && realmRepository) {
            const realmId = await realmRepository.resolveId(realmKey);

            if (!realmId) {
                return undefined;
            }

            qb.andWhere(`${alias}.realmId = :realmId`, { realmId });
        }

        return qb;
    }

    /**
     * Run a write, answering a unique index refusing the row with a conflict
     * rather than a server error: it is the losing side of a race
     * `checkUniqueness` can not close. Every write an adapter adds besides
     * `save` (e.g. `saveWithEA`) goes through here too.
     */
    protected async persist<O>(write: () => Promise<O>): Promise<O> {
        try {
            return await write();
        } catch (e) {
            if (isDatabaseUniqueViolationError(e)) {
                throw new EntityConflictError({ entity: this.options.entity });
            }

            throw e;
        }
    }

    /**
     * Load the attribute store onto rows a caller reads: every property, and
     * on a read by id or name (no query) the whole `attributes` map too.
     */
    protected async hydrateKeyValues(entities: T[], options: { attributes?: boolean } = {}): Promise<void> {
        if (this.options.attributes) {
            await hydrateAttributeStore(this.repository, this.options.alias, this.options.attributes, entities, options);
        }
    }

    /**
     * Narrow a query read to the rows the adapter serves. Every row by
     * default.
     */
    protected applyScope(_qb: SelectQueryBuilder<T>): void {
        // every row by default
    }

    protected async extendOne(_entity: T): Promise<void> {
        // no extension by default
    }

    protected async extendMany(_entities: T[]): Promise<void> {
        // no extension by default
    }
}
