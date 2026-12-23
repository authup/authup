/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ATTRIBUTE_NAME_LENGTH_MAX } from 'repoly';
import {
    Column,
    CreateDateColumn,
    Index,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { dateToISOStringTransformer } from '../helpers/index.ts';

/**
 * The columns every attribute table shares, under their snake_case names. An
 * entity declares `kind` and `valueType` itself, since the defaults differ.
 *
 * Not the `AttributeEntity` of `@repoly/typeorm`: typeorm keeps the column of
 * the base class when an entity declares it again, so its camelCase names
 * can not be changed.
 *
 * Upstream: tada5hi/repoly#11 (own columns until a redeclared one counts)
 */
@Index(['kind', 'name', 'valueHash'])
export abstract class BaseAttributeEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({
        type: 'varchar',
        length: ATTRIBUTE_NAME_LENGTH_MAX,
    })
    name: string;

    /**
     * The canonical text of `valueType`: the attribute store and the
     * attribute repositories encode on write and decode on read.
     */
    @Column({
        type: 'text',
        nullable: true,
    })
    value: string | null;

    /**
     * The hash a filter compares (`hashAttributeValue`), since `value` has no
     * length bound an index could hold. `NULL` for a row a filter never reads
     * (a secret).
     */
    @Column({
        name: 'value_hash',
        type: 'varchar',
        length: 64,
        nullable: true,
        select: false,
    })
    valueHash?: string | null;

    @CreateDateColumn({ name: 'created_at', transformer: dateToISOStringTransformer })
    createdAt: string;

    @UpdateDateColumn({ name: 'updated_at', transformer: dateToISOStringTransformer })
    updatedAt: string;
}
