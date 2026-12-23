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
import type { Realm, Role, RoleAttribute } from '@authup/core-kit';
import { AttributeKind, AttributeValueType } from 'repoly';
import { BaseAttributeEntity } from '../../entity/index.ts';
import { RealmEntity } from '../realm/index.ts';
import { RoleEntity } from '../role/entity.ts';

@Unique(['name', 'roleId', 'kind'])
@Index(['createdAt'])
@Index(['updatedAt'])
@Entity({ name: 'auth_role_attributes' })
export class RoleAttributeEntity extends BaseAttributeEntity implements RoleAttribute {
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
    @Column({ name: 'realm_id', nullable: true })
    realmId: Realm['id'] | null;

    @ManyToOne(() => RealmEntity, {
        onDelete: 'CASCADE',
        nullable: true,
    })
    @JoinColumn({ name: 'realm_id' })
    realm: RealmEntity | null;

    @Index()
    @Column({ name: 'role_id' })
    roleId: Role['id'];

    @ManyToOne(() => RoleEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'role_id' })
    role: RoleEntity;
}
