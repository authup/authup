/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    ATTRIBUTE_CUSTOM_KEYS_MAX,
    AttributeKind,
    decodeAttributeRow,
} from '@authup/core-kit';
import { EntityNotFoundError, ValidationError } from '@authup/errors';
import type { FindOptionsWhere, Repository, SelectQueryBuilder } from 'typeorm';
import { isRowLockSupported } from 'typeorm-extension';
import { resolveRowWriteLockMode } from '../helpers.ts';
import { encodeAttributeColumns } from '../../../../../adapters/database/helpers/index.ts';
import { EntityRepositoryAdapter } from '../entity/index.ts';
import type { EntityRepositoryAdapterOptions } from '../entity/index.ts';
import { lockAttributeParent } from './store.ts';
import type { AttributeRow } from './types.ts';

/**
 * The rows of an entity's custom attributes (`/<entity>-attributes`): the
 * internal rows of the same table (properties) are not served. A row is
 * stored as canonical text plus its type and read back decoded: every read
 * a caller gets passes `decodeAttributeValue`, and `save` writes the
 * encoded form of the row it is handed while that row keeps its decoded
 * value.
 */
export abstract class AttributeRepositoryAdapter<T extends AttributeRow> extends EntityRepositoryAdapter<T> {
    /**
     * The column naming the parent entity.
     */
    protected readonly foreignKey: keyof T & string;

    protected constructor(
        repository: Repository<T>,
        options: EntityRepositoryAdapterOptions,
        foreignKey: keyof T & string,
    ) {
        super(repository, options);

        this.foreignKey = foreignKey;
    }

    override async findOneBy(where: Record<string, any>): Promise<T | null> {
        const entity = await super.findOneBy({ ...where, kind: AttributeKind.CUSTOM });

        if (entity) {
            decodeAttributeRow(entity);
        }

        return entity;
    }

    override async findManyBy(where: Record<string, any>): Promise<T[]> {
        const entities = await super.findManyBy({ ...where, kind: AttributeKind.CUSTOM });

        for (const entity of entities) {
            decodeAttributeRow(entity);
        }

        return entities;
    }

    override async save(entity: T): Promise<T> {
        const row : T = {
            ...entity,
            ...encodeAttributeColumns(entity.value),
            kind: AttributeKind.CUSTOM,
        };

        const { id } = entity as { id?: string };

        const write = async (repository: Repository<T>) : Promise<T> => {
            const parentId = entity[this.foreignKey] as string | undefined;

            if (parentId) {
                // the first read of the transaction (see lockAttributeParent)
                await lockAttributeParent(repository.manager, {
                    target: repository.target,
                    foreignKey: this.foreignKey,
                }, parentId);
            }

            if (id) {
                // typeorm's save inserts a row it does not find: a stale
                // update of a row deleted meanwhile would add a key past the
                // count. The row is read under the parent's lock instead.
                const where : Record<string, unknown> = { id, kind: AttributeKind.CUSTOM };
                const current = await repository.findOne({
                    where: where as FindOptionsWhere<T>,
                    ...(isRowLockSupported(repository.manager) ? { lock: { mode: resolveRowWriteLockMode(repository.manager) } } : {}),
                });

                if (!current) {
                    throw new EntityNotFoundError();
                }
            } else {
                const count = await repository.countBy({
                    [this.foreignKey]: parentId,
                    kind: AttributeKind.CUSTOM,
                } as FindOptionsWhere<T>);

                if (count >= ATTRIBUTE_CUSTOM_KEYS_MAX) {
                    throw new ValidationError(`An entity holds at most ${ATTRIBUTE_CUSTOM_KEYS_MAX} custom attributes.`);
                }
            }

            return repository.save(row);
        };

        // on mysql and postgres the lock, the read and the write share one
        // transaction; better-sqlite3 runs them unlocked, one after another
        const { manager } = this.repository;
        const stored = await this.persist(() => (manager.queryRunner?.isTransactionActive ||
            !isRowLockSupported(manager) ?
            write(this.repository) :
            manager.transaction((transaction) => write(transaction.getRepository(this.repository.target)))));

        const output = Object.assign(entity, stored, { value: entity.value });

        // the filter column, which no read selects
        delete (output as { valueHash?: string | null }).valueHash;

        return output;
    }

    protected override async extendMany(entities: T[]): Promise<void> {
        for (const entity of entities) {
            decodeAttributeRow(entity);
        }
    }

    protected override applyScope(qb: SelectQueryBuilder<T>): void {
        qb.andWhere(`${this.options.alias}.kind = :kind`, { kind: AttributeKind.CUSTOM });
    }
}
