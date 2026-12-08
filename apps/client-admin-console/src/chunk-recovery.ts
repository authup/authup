/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RouteLocationNormalized, Router } from 'vue-router';

export const CHUNK_RECOVERY_STORAGE_KEY = 'authup:admin:chunk-recovery';

export type ChunkLoadRecoveryContext = {
    storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
    location?: Pick<Location, 'href' | 'assign' | 'reload'>,
    target?: Pick<EventTarget, 'addEventListener'>,
};

function isChunkLoadError(error: unknown) : boolean {
    return error instanceof Error &&
        /dynamically imported module|Importing a module script failed|Unable to preload CSS/.test(error.message);
}

function isCssPreloadError(error: unknown) : boolean {
    return error instanceof Error && error.message.startsWith('Unable to preload CSS');
}

/**
 * Every route is a lazy chunk, so a redeploy (new content hashes, the old
 * files gone) makes the next navigation's import() 404. Without a handler
 * vue-router aborts the navigation silently and the click does nothing; a
 * full load of the target picks up the new shell and its chunks instead.
 *
 * The load is one-shot per target and document: the marker names the url a
 * recovery was issued for and survives the load, so an asset that keeps
 * 404ing is loaded once rather than in a loop the initial navigation would
 * otherwise re-enter with no click in it. The returned function drops the
 * marker; call it once the app mounted, which proves the shell is fresh.
 *
 * A stylesheet that failed to preload during a navigation may be a transient
 * fetch failure rather than a redeploy: vite replaces the failed link on its
 * next preload attempt, so the navigation is retried in place once per target
 * and document before the full load.
 */
export function installChunkLoadRecovery(router: Router, context: ChunkLoadRecoveryContext = {}) : () => void {
    const storage = context.storage ?? window.sessionStorage;
    const location = context.location ?? window.location;
    const target = context.target ?? window;

    const retried = new Set<string>();

    // Navigations in flight, each with the first location of its redirect
    // chain: vue-router calls neither afterEach nor onError for a location a
    // guard redirected away from, so a new link of a chain drops its
    // predecessors. `current` is the latest one; only it may be retried.
    const pending = new Map<RouteLocationNormalized, unknown>();
    let current : RouteLocationNormalized | undefined;

    const settle = (to: RouteLocationNormalized) => {
        pending.delete(to);

        if (current === to) {
            current = undefined;
        }
    };

    const recover = (target: string, load: () => void) => {
        try {
            if (storage.getItem(CHUNK_RECOVERY_STORAGE_KEY) === target) {
                return;
            }

            storage.setItem(CHUNK_RECOVERY_STORAGE_KEY, target);
        } catch {
            // ignore: with no storage to record the attempt, recover as before.
        }

        load();
    };

    router.beforeEach((to) => {
        const chain = to.redirectedFrom ?? to;

        pending.forEach((entry, location) => {
            if (entry === chain) {
                pending.delete(location);
            }
        });

        pending.set(to, chain);
        current = to;
    });

    router.afterEach((to) => {
        settle(to);
    });

    router.onError((error, to) => {
        const superseded = current !== to;

        settle(to);

        if (!isChunkLoadError(error)) {
            return;
        }

        // vue-router's href is origin-relative while the preload handler stores
        // the document's absolute url; resolved against it, both name one
        // target the same way.
        const { href } = new URL(router.resolve(to).href, location.href);

        if (isCssPreloadError(error)) {
            // A newer navigation owns the page: retrying or loading this
            // target would cancel it.
            if (superseded) {
                return;
            }

            if (!retried.has(href)) {
                retried.add(href);
                router.push(to.fullPath).catch(() => undefined);

                return;
            }
        }

        recover(href, () => location.assign(href));
    });

    // The same failure one level down: a chunk that loaded but whose own
    // dependency (a stylesheet) did not. Vite raises it as an event. During a
    // navigation a stylesheet failure is left to reject it, so the handler
    // above can retry; anywhere else the document is reloaded.
    target.addEventListener('vite:preloadError', (event) => {
        if (pending.size > 0 && isCssPreloadError((event as Event & { payload?: unknown }).payload)) {
            return;
        }

        event.preventDefault();
        recover(location.href, () => location.reload());
    });

    return () => {
        try {
            storage.removeItem(CHUNK_RECOVERY_STORAGE_KEY);
        } catch {
            // ignore
        }
    };
}
