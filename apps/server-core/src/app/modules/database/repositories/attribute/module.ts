/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AttributeKind } from '@authup/core-kit';
import { decodeAttributeRow, encodeAttributeValue } from '@authup/core-kit';
import type { Repository, SelectQueryBuilder } from 'typeorm';
import { EntityRepositoryAdapter } from '../entity/index.ts';
import type { EntityRepositoryAdapterOptions } from '../entity/index.ts';
import type { AttributeRow } from './types.ts';

/**
 * An attribute row is stored as canonical text plus its type and read back
 * decoded: every read a caller gets passes `decodeAttributeValue`, and
 * `save` writes the encoded form of the row it is handed while that row
 * keeps its decoded value.
 */
export abstract class AttributeRepositoryAdapter<T extends AttributeRow> extends EntityRepositoryAdapter<T> {
    protected constructor(repository: Repository<T>, options: EntityRepositoryAdapterOptions) {
        super(repository, options);
    }

    protected abstract resolveKind(row: T): `${AttributeKind}`;

    override async findOneBy(where: Record<string, any>): Promise<T | null> {
        const entity = await super.findOneBy(where);

        if (entity) {
            decodeAttributeRow(entity);
        }

        return entity;
    }

    override async findManyBy(where: Record<string, any>): Promise<T[]> {
        const entities = await super.findManyBy(where);

        for (const entity of entities) {
            decodeAttributeRow(entity);
        }

        return entities;
    }

    override async save(entity: T): Promise<T> {
        const stored = await super.save({
            ...entity,
            ...encodeAttributeValue(entity.value),
            kind: this.resolveKind(entity),
        });

        return Object.assign(entity, stored, { value: entity.value });
    }

    protected override async extendMany(entities: T[]): Promise<void> {
        for (const entity of entities) {
            decodeAttributeRow(entity);
        }
    }

    /**
     * A `fields=` projection of `value` needs its type to decode it.
     */
    protected override applyRealmScopeSelect(qb: SelectQueryBuilder<T>, extraColumns: string[] = []): void {
        super.applyRealmScopeSelect(qb, [...extraColumns, 'valueType']);
    }
}
