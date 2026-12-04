/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AttributeKind } from '@authup/core-kit';
import { decodeAttributeValue, encodeAttributeValue } from '@authup/core-kit';
import type { ObjectLiteral } from '@authup/kit';
import { hasOwnProperty } from '@authup/kit';
import type {
    EntityManager,
    FindManyOptions,
    FindOneOptions,
    FindOptionsWhere,
    FindOptionsWhereProperty,
    Repository,
} from 'typeorm';
import { In } from 'typeorm';
import { isRowLockSupported } from 'typeorm-extension';
import type {
    EARepositoryAdapterOptions,
    EARepositoryEntityBase,
    EARepositoryFindOptions,
    EARepositoryPropertiesModifyFn,
    EARepositorySaveOptions,
} from './types.ts';

export class ExtraAttributesRepositoryAdapter<
    T extends ObjectLiteral = ObjectLiteral,
    A extends EARepositoryEntityBase = EARepositoryEntityBase,
> {
    protected repository : Repository<T>;

    public primaryColumn : keyof T;

    protected attributeRepository : Repository<A>;

    public attributeForeignColumn : keyof A;

    protected extra : EARepositoryPropertiesModifyFn<T, A>;

    protected kind : ((name: string) => `${AttributeKind}`) | undefined;

    protected entityProperties : ReadonlySet<string> | undefined;

    // ------------------------------------------------------------------------------

    constructor(ctx: EARepositoryAdapterOptions<T, A>) {
        let extra : EARepositoryPropertiesModifyFn<T, A>;

        if (ctx.attributeProperties) {
            extra = ctx.attributeProperties;
        } else {
            extra = (input) => input;
        }

        this.extra = extra;
        this.kind = ctx.attributeKind;

        this.repository = ctx.repository;
        this.primaryColumn = ctx.entityPrimaryColumn;
        this.attributeRepository = ctx.attributeRepository;
        this.attributeForeignColumn = ctx.attributeForeignColumn;
    }

    // ------------------------------------------------------------------------------

    async findOneWithEA(
        options: FindOneOptions<T>,
        extraOptions: EARepositoryFindOptions = {},
    ) : Promise<T | undefined> {
        const entity = await this.repository.findOne(options);

        if (!entity) {
            return undefined;
        }

        await this.extendWithEA(entity, extraOptions);

        return entity;
    }

    async findWithEA<
        E extends Record<string, any>,
    >(
        options: FindManyOptions<T>,
        extraOptions: EARepositoryFindOptions = {},
    ) : Promise<(T & E)[]> {
        const entities = await this.repository.find(options);

        return this.extendManyWithEA(entities, extraOptions);
    }

    /**
     * The parent row and its attribute rows are written in one transaction
     * (issue #3668), on the manager the write started on: an open transaction
     * is joined rather than a second pooled connection taken (#3526, #3539).
     * better-sqlite3 shares one query runner, so a transaction there would
     * nest inside whatever else is running; it writes without one.
     */
    async saveWithEA<E extends Record<string, any>>(
        input: T & E,
        attributes?: E,
        options?: EARepositorySaveOptions<T>,
    ) : Promise<T & E> {
        const { manager } = this.repository;

        if (
            manager.queryRunner?.isTransactionActive ||
            !isRowLockSupported(manager)
        ) {
            return this.saveWithEAIn(manager, input, attributes, options);
        }

        return manager.transaction((transaction) => this.saveWithEAIn(transaction, input, attributes, options));
    }

    protected async saveWithEAIn<E extends Record<string, any>>(
        manager: EntityManager,
        input: T & E,
        attributes?: E,
        options?: EARepositorySaveOptions<T>,
    ) : Promise<T & E> {
        const columns : string[] = [];

        for (let i = 0; i < this.repository.metadata.columns.length; i++) {
            columns.push(this.repository.metadata.columns[i].propertyName);
        }

        for (let i = 0; i < this.repository.metadata.relations.length; i++) {
            columns.push(this.repository.metadata.relations[i].propertyName);
        }

        let extra : Record<string, any> = {};

        if (attributes) {
            extra = { ...attributes };
        }

        const keys = Object.keys(input) as (keyof T)[];

        for (const key_ of keys) {
            const key = key_ as string;
            const index = columns.indexOf(key);

            if (index === -1) {
                extra[key] = input[key];
                delete input[key];
            }
        }

        await manager.save(this.repository.target, input);

        await this.saveEA(
            manager,
            input,
            extra,
            options,
        );

        const extraKeys = Object.keys(extra);

        for (const extraKey of extraKeys) {
            input[extraKey as keyof T] = extra[extraKey];
        }

        return input;
    }

    async findOneWithEAByPrimaryColumn<E extends Record<string, any>>(
        value: T[keyof T],
        extraOptions: EARepositoryFindOptions = {},
    ) : Promise<E> {
        const attributesByPrimary = await this.findWithEAByPrimaryColumn([value], extraOptions);

        return (attributesByPrimary[value as string] || {}) as E;
    }

    async extendWithEA<E extends Record<string, any>>(
        entity: T,
        extraOptions: EARepositoryFindOptions = {},
    ) : Promise<T & E> {
        const attributes = await this.findOneWithEAByPrimaryColumn<E>(entity[this.primaryColumn], extraOptions);

        this.assignAttributes(entity, attributes);

        return entity as T & E;
    }

    async findWithEAByPrimaryColumn<E extends Record<string, any>>(
        value: (T[keyof T])[],
        extraOptions: EARepositoryFindOptions = {},
    ) : Promise<Record<string, E>> {
        const where : FindOptionsWhere<A> = {};

        where[this.attributeForeignColumn as keyof FindOptionsWhere<A>] = In(value) as any;

        if (extraOptions.attributes) {
            where.name = In(extraOptions.attributes) as FindOptionsWhereProperty<A['name']>;
        }

        const attributes = await this.attributeRepository.find({ where });
        const output : Record<string, E> = {};

        for (const element of value) {
            const entityAttributes = attributes.filter(
                (attribute) => attribute[this.attributeForeignColumn] === element as unknown as A[keyof A],
            );

            output[element as string] = entityAttributes
                .reduce((acc, curr) => {
                    acc[curr.name as keyof E] = decodeAttributeValue(curr.valueType, curr.value) as E[keyof E];

                    return acc;
                }, {} as E);
        }

        return output;
    }

    async extendManyWithEA<E extends Record<string, any>>(
        entities: T[],
        extraOptions: EARepositoryFindOptions = {},
    ) : Promise<(T & E)[]> {
        const attributesByPrimaryKey = await this.findWithEAByPrimaryColumn(
            this.getPrimaryKeyValues(entities),
            extraOptions,
        );

        for (const entity of entities) {
            const attributes = attributesByPrimaryKey[entity[this.primaryColumn] as string];

            if (!attributes) {
                continue;
            }

            this.assignAttributes(entity, attributes);
        }

        return entities as (T & E)[];
    }

    /**
     * An attribute never replaces a column or relation of its parent. The
     * services refuse such a name on write, but a row written before they
     * did (or past them) would otherwise shadow the column on every read
     * that flattens the attributes, and the identity read serves the result
     * as claims (`email`).
     */
    protected assignAttributes(entity: T, attributes: Record<string, any>): void {
        const properties = this.getEntityProperties();
        const attributeKeys = Object.keys(attributes);

        for (const attributeKey of attributeKeys) {
            if (properties.has(attributeKey)) {
                continue;
            }

            entity[attributeKey as keyof T] = attributes[attributeKey] as T[keyof T];
        }
    }

    protected getEntityProperties(): ReadonlySet<string> {
        if (!this.entityProperties) {
            const { metadata } = this.repository;

            this.entityProperties = new Set([
                ...metadata.columns.map((column) => column.propertyName),
                ...metadata.relations.map((relation) => relation.propertyName),
            ]);
        }

        return this.entityProperties;
    }

    // ------------------------------------------------------------------------------

    private async saveEA(
        manager: EntityManager,
        parent: T,
        input: Record<string, any>,
        options: EARepositorySaveOptions<T> = {},
    ) {
        const foreignColumn = this.attributeForeignColumn as keyof A;
        const foreignColumnValue = parent[this.primaryColumn] as unknown as A[keyof A];

        const where : Partial<A> = {};

        where[foreignColumn] = foreignColumnValue;

        const attributeRepository = manager.getRepository(this.attributeRepository.target);
        const items = await attributeRepository.findBy(where);

        const itemsToDelete : A[] = [];
        const itemsToUpdate : A[] = [];

        const keysProcessed : string[] = [];

        // an own key set to `undefined` says nothing about the attribute:
        // it is absent, like a key the input does not carry
        input = Object.fromEntries(
            Object.entries(input).filter(([, value]) => typeof value !== 'undefined'),
        );

        for (const item of items) {
            if (hasOwnProperty(input, item.name)) {
                Object.assign(item, this.encode(item.name, input[item.name]));
                item[foreignColumn] = foreignColumnValue;

                itemsToUpdate.push(this.extra(item, parent));

                keysProcessed.push(item.name);
            } else if (!options.keepAll) {
                itemsToDelete.push(item);
            }
        }

        if (itemsToUpdate.length > 0) {
            await attributeRepository.save(itemsToUpdate);
        }

        if (itemsToDelete.length > 0) {
            await attributeRepository.remove(itemsToDelete);
        }

        const itemsToAdd : A[] = [];

        const keys = Object.keys(input);
        let keyIndex : number;

        for (const key of keys) {
            keyIndex = keysProcessed.indexOf(key);

            if (keyIndex === -1) {
                itemsToAdd.push(this.extra({
                    name: key,
                    ...this.encode(key, input[key]),
                    [foreignColumn]: foreignColumnValue,
                } as A, parent));
            }
        }

        if (itemsToAdd.length > 0) {
            await attributeRepository.insert(itemsToAdd);
        }
    }

    /**
     * The stored form of one attribute: the value as canonical text with
     * its type, plus the row's kind when the table distinguishes kinds by
     * name.
     */
    protected encode(name: string, value: unknown) : Partial<A> {
        const output = encodeAttributeValue(value) as Partial<A>;

        if (this.kind) {
            output.kind = this.kind(name);
        }

        return output;
    }

    getPrimaryKeyValues(entities: T[]) : T[keyof T][] {
        return entities.map((entity) => entity[this.primaryColumn as keyof T]);
    }
}
