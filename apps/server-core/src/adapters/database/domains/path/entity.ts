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
import { dateToISOStringTransformer } from '../../helpers/index.ts';
import {
    PATH_MAX_LENGTH,
    PATH_SEGMENT_MAX_LENGTH,
    type Path,
    type Realm,
} from '@authup/core-kit';
import { RealmEntity } from '../realm/index.ts';

@Entity({ name: 'auth_paths' })
@Unique(['path', 'realmId'])
// A global folder (realm_id NULL) is outside the constraint above, since every dialect treats
// NULLs as distinct. The migration ClientCertificatesGlobalFoldersAndRenames1797510475074 adds a unique index
// over the same tuple with the NULL coalesced; it is declared here, under a given name (the
// builder never names an index it does not synchronize), so the schema builder
// matches it by name and leaves it alone (synchronize: false), because an expression index
// cannot be described in entity metadata. Issue #3559.
@Index('IDX_auth_paths_global_path', { synchronize: false })
export class PathEntity implements Path {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({
        type: 'varchar',
        length: PATH_SEGMENT_MAX_LENGTH,
    })
    name: string;

    // The full slash path, derived from the parent chain by the service and
    // never accepted from a caller. What the URL, the prefix filter, the tree
    // and uniqueness read.
    @Column({
        type: 'varchar',
        length: PATH_MAX_LENGTH,
    })
    path: string;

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

    // ------------------------------------------------------------------

    @Index()
    @CreateDateColumn({ name: 'created_at', transformer: dateToISOStringTransformer })
    createdAt: string;

    @Index()
    @UpdateDateColumn({ name: 'updated_at', transformer: dateToISOStringTransformer })
    updatedAt: string;

    // ------------------------------------------------------------------

    @Index()
    @Column({
        name: 'parent_id',
        type: 'uuid',
        nullable: true,
    })
    parentId: Path['id'] | null;

    @ManyToOne(() => PathEntity, {
        onDelete: 'CASCADE',
        nullable: true,
    })
    @JoinColumn({ name: 'parent_id' })
    parent: Path | null;

    @Index()
    @Column({ name: 'realm_id', nullable: true })
    realmId: Realm['id'] | null;

    @ManyToOne(() => RealmEntity, {
        onDelete: 'CASCADE',
        nullable: true,
    })
    @JoinColumn({ name: 'realm_id' })
    realm: Realm | null;
}
