/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    Unique,
    UpdateDateColumn,
} from 'typeorm';
import type { Realm } from '@authup/core-kit';
import { AttributeKind, AttributeValueType } from '@authup/core-kit';
import { dateToISOStringTransformer } from '../../helpers/index.ts';
import { RealmEntity } from '../realm/index.ts';

/**
 * The settings of a realm (#4004), one row per set property.
 */
@Unique(['name', 'realmId', 'kind'])
@Index(['kind', 'name', 'valueHash'])
@Entity({ name: 'auth_realm_attributes' })
export class RealmAttributeEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({
        type: 'varchar',
        length: 255,
    })
    name: string;

    @Column({
        type: 'varchar',
        length: 16,
        default: AttributeKind.INTERNAL,
    })
    kind: `${AttributeKind}`;

    @Column({
        name: 'value_type',
        type: 'varchar',
        length: 16,
        default: AttributeValueType.STRING,
    })
    valueType: `${AttributeValueType}`;

    /**
     * The canonical text of `valueType` (`encodeAttributeValue`).
     */
    @Column({
        type: 'text',
        nullable: true,
    })
    value: string | null;

    /**
     * SHA-256 of the lowercased `value`, computed in node
     * (`hashAttributeValue`): what a filter on the attribute compares,
     * since `value` has no length bound an index could hold. `NULL` for a
     * row a filter never reads (a secret).
     */
    @Column({
        name: 'value_hash',
        type: 'varchar',
        length: 64,
        nullable: true,
        select: false,
    })
    valueHash?: string | null;

    // ------------------------------------------------------------------

    @Index()
    @Column({ name: 'realm_id' })
    realmId: Realm['id'];

    @ManyToOne(() => RealmEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'realm_id' })
    realm: RealmEntity;

    // ------------------------------------------------------------------

    @CreateDateColumn({ name: 'created_at', transformer: dateToISOStringTransformer })
    createdAt: string;

    @UpdateDateColumn({ name: 'updated_at', transformer: dateToISOStringTransformer })
    updatedAt: string;
}
