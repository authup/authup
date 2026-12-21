/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';
import type { UserMinimal } from './types.ts';

export function buildUserStorageKey(cookiePrefix: string = '') : string {
    return `${cookiePrefix}authup.user`;
}

/**
 * The browser's local storage, or nothing where there is none (a server
 * render) or reading it is refused (a blocked or sandboxed storage throws
 * on access).
 */
function getLocalStorage() : Storage | undefined {
    try {
        return typeof window === 'undefined' ? undefined : window.localStorage ?? undefined;
    } catch {
        return undefined;
    }
}

/**
 * The stored user, or nothing when there is none, the entry is malformed or
 * the storage is unavailable.
 */
export function readStoredUser(key: string) : UserMinimal | undefined {
    const storage = getLocalStorage();

    if (!storage) {
        return undefined;
    }

    try {
        const raw = storage.getItem(key);

        if (!raw) {
            return undefined;
        }

        const data = JSON.parse(raw);

        if (
            !isObject(data) ||
            typeof data.id !== 'string' ||
            typeof data.name !== 'string'
        ) {
            return undefined;
        }

        return {
            id: data.id,
            name: data.name,
            displayName: typeof data.displayName === 'string' ? data.displayName : null,
            email: typeof data.email === 'string' ? data.email : '',
        };
    } catch {
        return undefined;
    }
}

/**
 * Store the user, or remove the entry for none. Without a storage, or with
 * one that refuses the write (quota), nothing is stored.
 */
export function writeStoredUser(key: string, user: UserMinimal | null) : void {
    const storage = getLocalStorage();

    if (!storage) {
        return;
    }

    try {
        if (user) {
            storage.setItem(key, JSON.stringify(user));
        } else {
            storage.removeItem(key);
        }
    } catch {
        // nothing stored
    }
}
