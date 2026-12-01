/*
 * Copyright (c) 2026.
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
    PrimaryGeneratedColumn,
    Unique,
} from 'typeorm';
import type { Event, EventReference } from '@authup/core-kit';
import { EventEntity } from '../event/index.ts';

// One row per entity an audit event touches. The event owns its references:
// the retention sweep of auth_events cascades here. No subscriber.
@Unique(['eventId', 'refType', 'refId'])
@Index(['refId', 'refType'])
@Entity({ name: 'auth_event_references' })
export class EventReferenceEntity implements EventReference {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'event_id', type: 'uuid' })
    eventId: string;

    @Column({
        name: 'ref_type',
        type: 'varchar',
        length: 64,
    })
    refType: string;

    @Column({
        name: 'ref_id',
        type: 'varchar',
        length: 64,
    })
    refId: string;

    @ManyToOne(() => EventEntity, (event) => event.references, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'event_id' })
    event: Event;
}
