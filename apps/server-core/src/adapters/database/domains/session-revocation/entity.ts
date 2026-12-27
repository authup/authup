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
    PrimaryGeneratedColumn,
} from 'typeorm';
import type { SessionRevocation } from '../../../../core/index.ts';
import { dateToISOStringTransformer } from '../../helpers/index.ts';

// Holds a row only while the sessions it names are being revoked. No foreign
// key: a row outliving its subject finds no session and is removed.
// No subscriber: not cached, not audited, not realtime-broadcast.
@Entity({ name: 'auth_session_revocations' })
export class SessionRevocationEntity implements SessionRevocation {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({
        type: 'varchar',
        length: 64,
    })
    sub: string;

    @Column({
        name: 'sub_kind',
        type: 'varchar',
        length: 64,
    })
    subKind: string;

    @Column({
        name: 'kept_session_id',
        type: 'uuid',
        nullable: true,
        default: null,
    })
    keptSessionId: string | null;

    @Column({
        name: 'failed_session_ids',
        type: 'simple-json',
        nullable: true,
        default: null,
    })
    failedSessionIds: string[] | null;

    // On sqlite this and the one of the session have a resolution of a second:
    // a retry ends a session opened within the same one, never too few.
    @CreateDateColumn({ name: 'created_at', transformer: dateToISOStringTransformer })
    createdAt: string;
}
