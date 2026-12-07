/*
 * Copyright (c) 2021-2021.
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
import { dateToISOStringTransformer } from '../../helpers/index.ts';
import type { IdentityProvider, IdentityProviderAttribute, Realm } from '@authup/core-kit';
import { AttributeKind, AttributeValueType } from '@authup/core-kit';
import { IdentityProviderEntity } from '../identity-provider/entity.ts';
import { RealmEntity } from '../realm/index.ts';

@Unique(['name', 'providerId', 'kind'])
@Index(['kind', 'name', 'valueHash'])
@Entity({ name: 'auth_identity_provider_attributes' })
export class IdentityProviderAttributeEntity implements IdentityProviderAttribute {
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
        default: AttributeValueType.LEGACY,
    })
    valueType: `${AttributeValueType}`;

    /**
     * The canonical text of `valueType` (`encodeAttributeValue`): the
     * repository adapters encode on write and decode on read.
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
    @Column({ name: 'provider_id' })
    providerId: IdentityProvider['id'];

    @ManyToOne(() => IdentityProviderEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'provider_id' })
    provider: IdentityProviderEntity;

    // ------------------------------------------------------------------
    @Index()
    @Column({ name: 'realm_id', nullable: true })
    realmId: Realm['id'] | null;

    @ManyToOne(() => RealmEntity, {
        onDelete: 'CASCADE',
        nullable: true,
    })
    @JoinColumn({ name: 'realm_id' })
    realm: RealmEntity | null;

    // ------------------------------------------------------------------

    @CreateDateColumn({ name: 'created_at', transformer: dateToISOStringTransformer })
    createdAt: string;

    @UpdateDateColumn({ name: 'updated_at', transformer: dateToISOStringTransformer })
    updatedAt: string;
}
