/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/* global localStorage */

import { isUUID } from '@authup/kit';

const RECENT_REALMS_LIMIT = 5;

function buildKey(userId: string) : string {
    return `authup:recent-realms:${userId}`;
}

/**
 * The ids of the realms the user switched between last in this browser,
 * newest first. Kept per user and past a sign-out, as ids only: who may
 * read a realm, and whether it still exists, is asked when they are listed.
 */
export function readRecentRealmIds(userId: string | null | undefined) : string[] {
    if (!userId) {
        return [];
    }

    // the `localStorage` getter itself throws where site data is blocked
    try {
        const ids : unknown = JSON.parse(localStorage.getItem(buildKey(userId)) ?? '[]');

        return Array.isArray(ids) ?
            ids.filter((id): id is string => typeof id === 'string' && isUUID(id)).slice(0, RECENT_REALMS_LIMIT) :
            [];
    } catch {
        return [];
    }
}

/**
 * Put realms at the front of the list, in the order given.
 */
export function saveRecentRealmIds(userId: string | null | undefined, ids: string[]) : void {
    if (!userId) {
        return;
    }

    const next = [...new Set([...ids, ...readRecentRealmIds(userId)])].slice(0, RECENT_REALMS_LIMIT);

    try {
        localStorage.setItem(buildKey(userId), JSON.stringify(next));
    } catch {
        // the list is a convenience: switching works without it
    }
}
