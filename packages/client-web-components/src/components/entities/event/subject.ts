/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ICondition } from '@rapiq/core';
import { and, eq, or } from '@rapiq/core';
import type { EventInvolvement, EventSubject } from './types.ts';

/**
 * The events involving a subject: those referencing it ("changes"), those it
 * performed ("actions"), or either when no involvement is named. Only a
 * subject that can act (a user or a client) performs events; for any other
 * pass `changes`.
 */
export function buildEventSubjectCondition(subject: EventSubject, involvement?: EventInvolvement) : ICondition {
    const changes = and(eq('references.refType', subject.type), eq('references.refId', subject.id));

    if (involvement === 'changes') {
        return changes;
    }

    const actions = and(eq('actorType', subject.type), eq('actorId', subject.id));

    if (involvement === 'actions') {
        return actions;
    }

    return or(changes, actions);
}
