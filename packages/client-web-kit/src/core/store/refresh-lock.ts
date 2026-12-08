/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CookieName } from '@authup/core-http-kit';
import type { RefreshLockManager } from './types.ts';

const REFRESH_LOCK_NAME = `authup:${CookieName.REFRESH_TOKEN}`;

/**
 * How long a refresh waits for the lock before it runs unlocked. A refresh
 * normally holds it for one round-trip; the bound keeps a hung `/token`, or a
 * refresh its holder's own `/token` 401 started, from stalling every tab.
 */
export const REFRESH_LOCK_WAIT_MS = 10_000;

function getLockManager() : RefreshLockManager | undefined {
    if (typeof navigator === 'undefined') {
        return undefined;
    }

    const { locks } = navigator as Navigator & { locks?: RefreshLockManager };

    return locks && typeof locks.request === 'function' ? locks : undefined;
}

let queue : Promise<void> | undefined;

function waitAtMost(promise: Promise<void>, ms: number) : Promise<void> {
    let timeout : ReturnType<typeof setTimeout> | undefined;

    return Promise.race([
        promise,
        new Promise<void>((resolve) => {
            timeout = setTimeout(resolve, ms);
        }),
    ]).finally(() => clearTimeout(timeout));
}

/**
 * One refresh after another in this tab, for a browser without the Web
 * Locks API (an insecure context): two refreshes of one tab must not
 * present the same refresh token either. An idle queue runs the refresh
 * at once, as an unlocked refresh would; a busy one is waited on for at
 * most as long as the lock would be.
 */
function runQueued<T>(fn: () => Promise<T>) : Promise<T> {
    const run = queue ? waitAtMost(queue, REFRESH_LOCK_WAIT_MS).then(() => fn()) : fn();
    const settled = run.then(() => undefined, () => undefined);

    queue = settled;

    settled.then(() => {
        if (queue === settled) {
            queue = undefined;
        }
    });

    return run;
}

/**
 * Run a refresh while holding the origin-wide refresh lock, so two tabs
 * never present the same refresh token (#3925). Without the Web Locks API
 * the refreshes of one tab still run one after another; once the wait for
 * the lock runs out, the refresh runs unlocked.
 */
export async function runWithRefreshLock<T>(fn: () => Promise<T>) : Promise<T> {
    const locks = getLockManager();

    if (!locks) {
        // a server render never refreshes, and a queue there would be shared across requests
        return typeof window === 'undefined' ? fn() : runQueued(fn);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REFRESH_LOCK_WAIT_MS);

    let granted = false;

    try {
        return await locks.request(REFRESH_LOCK_NAME, { signal: controller.signal }, () => {
            granted = true;
            clearTimeout(timeout);

            return fn();
        });
    } catch (e) {
        if (granted) {
            throw e;
        }

        return fn();
    } finally {
        clearTimeout(timeout);
    }
}
