/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { UserMinimal } from './types.ts';

export function buildUserStorageKey(cookiePrefix: string = '') : string {
    return `${cookiePrefix}authup.user`;
}

/**
 * The stored user, or nothing when there is none, the entry is malformed or
 * the storage is unavailable (private mode).
 */
export function readStoredUser(key: string) : UserMinimal | undefined {
    try {
        const raw = window.localStorage.getItem(key);

        if (!raw) {
            return undefined;
        }

        const data = JSON.parse(raw);

        if (
            typeof data !== 'object' ||
            data === null ||
            typeof data.id !== 'string' ||
            typeof data.name !== 'string'
        ) {
            return undefined;
        }

        return {
            id: data.id,
            name: data.name,
            displayName: typeof data.displayName === 'string' ? data.displayName : null,
            email: typeof data.email === 'string' ? data.email : null,
        };
    } catch {
        return undefined;
    }
}

/**
 * Store the user, or remove the entry for none. A storage that refuses
 * (private mode, quota) stores nothing.
 */
export function writeStoredUser(key: string, user: UserMinimal | null) : void {
    try {
        if (user) {
            window.localStorage.setItem(key, JSON.stringify(user));
        } else {
            window.localStorage.removeItem(key);
        }
    } catch {
        // nothing stored
    }
}
