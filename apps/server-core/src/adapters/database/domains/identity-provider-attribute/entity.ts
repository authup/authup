/*
 * Copyright (c) 2021-2021.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    Column,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    Unique,
} from 'typeorm';
import type { IdentityProvider, IdentityProviderAttribute, Realm } from '@authup/core-kit';
import { AttributeKind, AttributeValueType } from 'repoly';
import { BaseAttributeEntity } from '../../entity/index.ts';
import { IdentityProviderEntity } from '../identity-provider/entity.ts';
import { RealmEntity } from '../realm/index.ts';

@Unique(['name', 'providerId', 'kind'])
@Entity({ name: 'auth_identity_provider_attributes' })
export class IdentityProviderAttributeEntity extends BaseAttributeEntity implements IdentityProviderAttribute {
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
}
