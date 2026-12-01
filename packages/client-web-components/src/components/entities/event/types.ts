/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/** A filter field of the event data view's panel. */
export type EventDataViewField = 'search' | 'date' | 'involvement' | 'scope' | 'event' | 'actor' | 'performer' | 'ref' | 'client';

/** How an event involves a subject: it references the subject, or the subject performed it. */
export type EventInvolvement = 'changes' | 'actions';

/** The record whose activity a view lists. */
export type EventSubject = {
    type: string,
    id: string,
};
