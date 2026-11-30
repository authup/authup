/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { LocationQueryRaw, Router } from 'vue-router';

/** A patch of query keys; `''`, `null` or `undefined` removes a key. */
export type RouteQueryPatch = Record<string, string | null | undefined>;

/** The writes waiting for the next navigation, one batch per router. */
const pendingPatches = new WeakMap<Router, RouteQueryPatch>();

/**
 * The query of the navigation this module requested and is still waiting
 * on, with the path it was requested for.
 */
const requestedQueries = new WeakMap<Router, { path: string, query: LocationQueryRaw }>();

function flush(router: Router) {
    const patch = pendingPatches.get(router) ?? {};

    pendingPatches.delete(router);

    // Build on the query still on its way, not on the current route: the
    // route only changes once a navigation passed its guards, and a write
    // made in between would otherwise drop the earlier write's keys. Only
    // for the same path: a pending write for a page the visitor has left
    // since must not leak its keys into the page they are on.
    const current = router.currentRoute.value;
    const requested = requestedQueries.get(router);
    const query : LocationQueryRaw = { ...(requested && requested.path === current.path ? requested.query : current.query) };

    for (const [key, value] of Object.entries(patch)) {
        if (value) {
            query[key] = value;
        } else {
            delete query[key];
        }
    }

    const entry = { path: current.path, query };

    requestedQueries.set(router, entry);

    router.replace({ query }).finally(() => {
        if (requestedQueries.get(router) === entry) {
            requestedQueries.delete(router);
        }
    });
}

/**
 * Write keys into the current route's query. Every writer of a page's query
 * (filters, table sort, folder scope) goes through here, so writes made in
 * one tick become one navigation and a write made while a navigation is
 * pending builds on it: two independent `router.replace` calls each spread
 * the query they read, and the second drops the first one's key.
 */
export function writeRouteQuery(router: Router, patch: RouteQueryPatch) : void {
    let pending = pendingPatches.get(router);

    if (!pending) {
        pending = {};
        pendingPatches.set(router, pending);
        queueMicrotask(() => flush(router));
    }

    Object.assign(pending, patch);
}
