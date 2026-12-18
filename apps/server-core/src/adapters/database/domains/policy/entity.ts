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
    Tree,
    TreeChildren,
    TreeParent,
    Unique,
    UpdateDateColumn,
} from 'typeorm';
import { dateToISOStringTransformer } from '../../helpers/index.ts';
import type {
    Client,
    Path,
    Policy,
    Realm,
} from '@authup/core-kit';
import { ClientEntity } from '../client/entity.ts';
import { PathEntity } from '../path/entity.ts';
import { RealmEntity } from '../realm/index.ts';

@Unique(['name', 'clientId', 'realmId'])
// A global or clientless row (realm_id or client_id NULL) is outside the constraint above,
// since every dialect treats NULLs as distinct. The migration ClientOwnedPolicies1796816597381
// (re)creates a unique index over the same tuple with client_id and realm_id coalesced (first
// added by WidenClientSecretAndGlobalUniqueness1788782400000); it is declared here, under a given name (the
// builder never names an index it does not synchronize), so the schema builder
// matches it by name and leaves it alone (synchronize: false), because an expression index
// cannot be described in entity metadata. Issue #3559.
@Index('IDX_auth_policies_global_name', { synchronize: false })
@Entity({ name: 'auth_policies' })
@Tree('closure-table', {
    closureTableName: 'auth_policy_tree',
    ancestorColumnName: () => 'ancestor_id',
    descendantColumnName: () => 'descendant_id',
})
export class PolicyEntity implements Policy {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index()
    @Column({
        name: 'built_in',
        type: 'boolean',
        default: false,
    })
    builtIn: boolean;

    @Index()
    @Column({
        type: 'varchar',
        length: 64,
    })
    type: string;

    @Column({
        type: 'varchar',
        length: 128,
    })
    name: string;

    @Index()
    @Column({
        name: 'display_name',
        type: 'varchar',
        length: 256,
        nullable: true,
    })
    displayName: string | null;

    @Column({
        type: 'text',
        nullable: true,
    })
    description: string | null;

    @Column({
        type: 'boolean',
        default: false,
    })
    invert: boolean;

    @TreeChildren({ cascade: true })
    children: PolicyEntity[];

    @Index()
    @Column({ name: 'parent_id', nullable: true })
    parentId: Policy['id'] | null;

    @TreeParent({ onDelete: 'CASCADE' })
    @JoinColumn({ name: 'parent_id' })
    parent: Policy | null;

    @Index()
    @Column({ name: 'client_id', nullable: true })
    clientId: Client['id'] | null;

    @ManyToOne(() => ClientEntity, {
        onDelete: 'CASCADE',
        nullable: true,
    })
    @JoinColumn({ name: 'client_id' })
    client: Client | null;

    @Index()
    @Column({ name: 'realm_id', nullable: true })
    realmId: Realm['id'] | null;

    @ManyToOne(() => RealmEntity, {
        onDelete: 'CASCADE',
        nullable: true,
    })
    @JoinColumn({ name: 'realm_id' })
    realm: Realm | null;

    @Index()
    @Column({
        name: 'path_id',
        type: 'uuid',
        nullable: true,
    })
    pathId: Path['id'] | null;

    @ManyToOne(() => PathEntity, {
        onDelete: 'SET NULL',
        nullable: true,
    })
    @JoinColumn({ name: 'path_id' })
    path: Path | null;

    @Index()
    @CreateDateColumn({ name: 'created_at', transformer: dateToISOStringTransformer })
    createdAt: string;

    @Index()
    @UpdateDateColumn({ name: 'updated_at', transformer: dateToISOStringTransformer })
    updatedAt: string;
}
