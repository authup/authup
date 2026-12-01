/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';
import type { ClientTestAttempt, ClientTestCallbackResult } from './types.ts';

const ATTEMPT_PREFIX = 'authup:client-test:attempt:';
const RESULT_PREFIX = 'authup:client-test:result:';

function read(key: string) : unknown {
    try {
        const raw = sessionStorage.getItem(key);

        return raw ? JSON.parse(raw) : undefined;
    } catch {
        return undefined;
    }
}

function write(key: string, value: unknown) : void {
    try {
        sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
        // storage blocked: the run cannot be resumed, the callback says so
    }
}

function remove(key: string) : void {
    try {
        sessionStorage.removeItem(key);
    } catch {
        // nothing stored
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
