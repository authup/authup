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
import type { Realm, User, UserAttribute } from '@authup/core-kit';
import { AttributeKind, AttributeValueType } from 'repoly';
import { BaseAttributeEntity } from '../../entity/index.ts';
import { RealmEntity } from '../realm/index.ts';
import { UserEntity } from '../user/entity.ts';

@Unique(['name', 'userId', 'kind'])
@Index(['createdAt'])
@Index(['updatedAt'])
@Entity({ name: 'auth_user_attributes' })
export class UserAttributeEntity extends BaseAttributeEntity implements UserAttribute {
    @Column({
        type: 'varchar',
        length: 16,
        default: AttributeKind.CUSTOM,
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
    @Column({ name: 'realm_id' })
    realmId: Realm['id'];

    @ManyToOne(() => RealmEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'realm_id' })
    realm: RealmEntity;

    @Index()
    @Column({ name: 'user_id' })
    userId: User['id'];

    @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: UserEntity;
}
