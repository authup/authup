/*
 * Copyright (c) 2021-2021.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    Client,
    Path,
    Realm,
    Role,
} from '@authup/core-kit';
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
import { ClientEntity } from '../client/entity.ts';
import { PathEntity } from '../path/entity.ts';
import { RealmEntity } from '../realm/index.ts';

@Entity({ name: 'auth_roles' })
@Unique(['name', 'clientId', 'realmId'])
// A row with a NULL in the key (a global row, or a realm-scoped one with no client) is outside
// the constraint above, since every dialect treats NULLs as distinct. The migration
// WidenClientSecretAndGlobalUniqueness1788782400000 adds a
// unique index over the same tuple with the NULLs coalesced; it is declared here, under a
// given name (the builder never names an index it does not synchronize), so the
// schema builder matches it by name and leaves it alone (synchronize: false), because an
// expression index cannot be described in entity metadata. Issue #3559.
@Index('IDX_auth_roles_global_name', { synchronize: false })
export class RoleEntity implements Role {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index()
    @Column({
        name: 'built_in',
        type: 'boolean',
        default: false,
    })
    builtIn: boolean;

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

    @Index()
    @Column({
        type: 'varchar',
        length: 16,
        nullable: true,
    })
    target: string | null;

    // ------------------------------------------------------------------

    @Index()
    @Column({ name: 'client_id', nullable: true })
    clientId: Client['id'] | null;

    @ManyToOne(() => ClientEntity, {
        onDelete: 'CASCADE',
        nullable: true,
    })
    @JoinColumn({ name: 'client_id' })
    client: Client | null;

    // ------------------------------------------------------------------

    @Index()
    @Column({ name: 'realm_id', nullable: true })
    realmId: Realm['id'] | null;

    @ManyToOne(() => RealmEntity, {
        onDelete: 'CASCADE',
        nullable: true,
    })
    @JoinColumn({ name: 'realm_id' })
    realm: Realm | null;

    // ------------------------------------------------------------------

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

    // ------------------------------------------------------------------

    @Index()
    @CreateDateColumn({ name: 'created_at', transformer: dateToISOStringTransformer })
    createdAt: string;

    @Index()
    @UpdateDateColumn({ name: 'updated_at', transformer: dateToISOStringTransformer })
    updatedAt: string;
}
