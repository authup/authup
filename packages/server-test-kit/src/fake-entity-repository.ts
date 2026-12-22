/*
 * Copyright (c) 2025-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { isUUID } from '@authup/kit';
import type { ObjectLiteral } from '@authup/kit';
import type { IQuery } from '@rapiq/core';
import type { EntityRepositoryLookupOptions, IEntityRepository } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';

export type FakeEntityRepositoryOptions<T extends ObjectLiteral> = {
    /**
     * Column values a seeded row carries unless the seed names them. A row
     * loaded from the database carries every column, so a nullable column
     * (`realmId`) is `null` rather than absent.
     */
    defaults?: Partial<T>,
};

export class FakeEntityRepository<T extends ObjectLiteral> implements IEntityRepository<T> {
    protected store: T[] = [];

    protected defaults: Partial<T>;

    constructor(options: FakeEntityRepositoryOptions<T> = {}) {
        this.defaults = options.defaults || {};
    }

    protected joinColumnHandler: ((data: Partial<T>) => void | Promise<void>) | undefined;

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    async findMany(query: IQuery): Promise<EntityRepositoryFindManyResult<T>> {
        return {
            data: [...this.store],
            meta: {
                total: this.store.length,
                offset: 0,
                limit: 50,
            },
        };
    }

    async findOneById(id: string): Promise<T | null> {
        return this.store.find((e) => e.id === id) ?? null;
    }

    async findOneByName(name: string, options: EntityRepositoryLookupOptions = {}): Promise<T | null> {
        const realm = options.realmKey;

        return this.store.find((e) => {
            if (e.name !== name) {
                return false;
            }

            if (realm !== undefined && e.realmId !== realm) {
                return false;
            }

            return true;
        }) ?? null;
    }

    async findOneByIdOrName(idOrName: string, options?: EntityRepositoryLookupOptions): Promise<T | null> {
        if (isUUID(idOrName)) {
            return this.findOneById(idOrName);
        }

        return this.findOneByName(idOrName, options);
    }

    async findManyBy(where: Record<string, any>): Promise<T[]> {
        return this.store.filter((e) => this.matchesWhere(e, where));
    }

    async findOneBy(where: Record<string, any>): Promise<T | null> {
        return this.store.find((e) => this.matchesWhere(e, where)) ?? null;
    }

    create(data: Partial<T>): T {
        return {
            id: randomUUID(),
            ...data,
        } as unknown as T;
    }

    merge(entity: T, data: Partial<T>): T {
        Object.assign(entity, data);

        return entity;
    }

    async save(entity: T): Promise<T> {
        const idx = this.store.findIndex((e) => e.id === entity.id);

        if (idx >= 0) {
            this.store[idx] = entity;
        } else {
            this.store.push(entity);
        }

        return entity;
    }

    async remove(entity: T): Promise<void> {
        const idx = this.store.findIndex((e) => e.id === entity.id);

        if (idx >= 0) {
            this.store.splice(idx, 1);
        }
    }

    async validateJoinColumns(data: Partial<T>): Promise<void> {
        if (this.joinColumnHandler) {
            await this.joinColumnHandler(data);
        }
    }

    onValidateJoinColumns(handler: (data: Partial<T>) => void | Promise<void>) {
        this.joinColumnHandler = handler;
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    async checkUniqueness(data?: Partial<T>, existing?: T): Promise<void> {
        // no-op in fake
    }

    getAll(): T[] {
        return [...this.store];
    }

    clear() {
        this.store = [];
    }

    seed(entities: Partial<T>[]): T[];

    seed(entity: Partial<T>): T;

    seed(input: Partial<T> | Partial<T>[]): T | T[] {
        if (Array.isArray(input)) {
            const created = input.map((entity) => this.create({ ...this.defaults, ...entity }));

            this.store.push(...created);

            return created;
        }

        const created = this.create({ ...this.defaults, ...input });

        this.store.push(created);

        return created;
    }

    private matchesWhere(entity: T, where: Record<string, any>): boolean {
        // `null` matches an unset column too, as `IS NULL` does, and a list
        // matches any of its members, as `IN` does.
        return Object.entries(where).every(([key, value]) => {
            if (value === null) {
                return entity[key] === null || typeof entity[key] === 'undefined';
            }

            if (Array.isArray(value)) {
                return value.includes(entity[key]);
            }

            return entity[key] === value;
        });
    }
}
