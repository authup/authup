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
 * Whether a subject performs events: a user or a client as their actor, a
 * session as the session they ran in. Any other subject only has changes.
 */
export function isEventSubjectActing(type: string) : boolean {
    return type === 'user' || type === 'client' || type === 'session';
}

/**
 * The events involving a subject: those referencing it ("changes"), those it
 * performed ("actions"), or either when no involvement is named. A subject that
 * does not act (see {@link isEventSubjectActing}) only has changes.
 */
export function buildEventSubjectCondition(subject: EventSubject, involvement?: EventInvolvement) : ICondition {
    const changes = and(eq('references.refType', subject.type), eq('references.refId', subject.id));

    if (involvement === 'changes' || !isEventSubjectActing(subject.type)) {
        return changes;
    }

    const actions = subject.type === 'session' ?
        eq('sessionId', subject.id) :
        and(eq('actorType', subject.type), eq('actorId', subject.id));

    if (involvement === 'actions') {
        return actions;
    }

    return or(changes, actions);
}
