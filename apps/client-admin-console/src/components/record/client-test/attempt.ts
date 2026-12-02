/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';
import type { ClientTestAttempt, ClientTestCallbackResult } from './types.ts';

const PREFIX = 'authup:client-test:';
const ATTEMPT_PREFIX = `${PREFIX}attempt:`;
const RESULT_PREFIX = `${PREFIX}result:`;

/** How long a started run stays redeemable: long enough to sign in. */
export const CLIENT_TEST_ATTEMPT_TTL = 10 * 60 * 1000;

type Entry = {
    expiresAt: number,
    value: unknown,
};

// local storage, not session storage: the authorization request may run in
// a tab opened with noopener, which starts with a session storage of its own
function storage() : Storage | undefined {
    try {
        return localStorage;
    } catch {
        return undefined;
    }
}

function isEntry(value: unknown) : value is Entry {
    return isObject(value) && typeof value.expiresAt === 'number';
}

function remove(key: string) : void {
    try {
        storage()?.removeItem(key);
    } catch {
        // nothing stored
    }
}

function read(key: string) : unknown {
    try {
        const raw = storage()?.getItem(key);
        const entry : unknown = raw ? JSON.parse(raw) : undefined;

        if (!isEntry(entry)) {
            return undefined;
        }

        if (entry.expiresAt <= Date.now()) {
            remove(key);

            return undefined;
        }

        return entry.value;
    } catch {
        return undefined;
    }
}

/** Drop every run nobody finished, so no verifier outlives its window. */
function prune() : void {
    const target = storage();

    if (!target) {
        return;
    }

    const keys : string[] = [];

    for (let i = 0; i < target.length; i++) {
        const key = target.key(i);

        if (key && key.startsWith(PREFIX)) {
            keys.push(key);
        }
    }

    keys.forEach((key) => read(key));
}

function write(key: string, value: unknown) : void {
    prune();

    try {
        const entry : Entry = { expiresAt: Date.now() + CLIENT_TEST_ATTEMPT_TTL, value };

        storage()?.setItem(key, JSON.stringify(entry));
    } catch {
        // storage blocked: the run cannot be resumed, the callback says so
    }
}

export function saveAttempt(attempt: ClientTestAttempt) : void {
    write(ATTEMPT_PREFIX + attempt.state, attempt);
}

export function readAttempt(state: string) : ClientTestAttempt | undefined {
    const value = read(ATTEMPT_PREFIX + state);

    if (!isObject(value) || value.state !== state || typeof value.verifier !== 'string') {
        return undefined;
    }

    return value as ClientTestAttempt;
}

export function deleteAttempt(state: string) : void {
    remove(ATTEMPT_PREFIX + state);
    remove(RESULT_PREFIX + state);
}

export function saveResult(state: string, result: ClientTestCallbackResult) : void {
    write(RESULT_PREFIX + state, result);
}

export function readResult(state: string) : ClientTestCallbackResult | undefined {
    const value = read(RESULT_PREFIX + state);

    return isObject(value) ? value as ClientTestCallbackResult : undefined;
}
