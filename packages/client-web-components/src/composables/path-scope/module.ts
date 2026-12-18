/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { buildPathScopeCondition, injectHTTPClient } from '@authup/client-web-kit';
import type { Path } from '@authup/core-kit';
import type { ObjectLiteral } from '@authup/kit';
import type { ICondition } from '@rapiq/core';
import {
    and,
    defineQuery,
    eq,
    inArray,
} from '@rapiq/core';
import { readStoreValue } from '@vuecs/core';
import {
    computed,
    ref,
    toValue,
    watch,
} from 'vue';
import type {
    PathScope,
    PathScopeContext,
    PathScopeFilters,
    PathScopePage,
    ReloadableCollection,
} from './types.ts';

/** The query parameter a folder-scoped collection page carries its folder in. */
export const PATH_SCOPE_QUERY_KEY = 'path';

/**
 * How many folders one request reads. It is the path schema's own
 * `pagination.maxLimit`, so asking for more is a 400.
 */
export const PATH_SCOPE_LIMIT = 50;

/**
 * ponytail: how many pages a subtree lookup walks before it gives up, so the
 * ceiling is 10 pages of 50 = 500 folders. A realm past that scopes nothing
 * and says so: the list is shown unnarrowed rather than silently short, which
 * is the one thing a folder filter must never be.
 */
export const PATH_SCOPE_PAGE_LIMIT = 10;

/**
 * How many ids a scope may carry, the SECOND ceiling and in practice the one
 * that fires: the ids travel as one `IN` in a query string, which measures
 * about 41 characters each, so 300 is roughly 12 KB and 400 already outgrows
 * node's default 16 KB header budget. A list that cannot travel is truncated
 * like one that was never assembled, since a failed list request is no better
 * an answer than a short one.
 */
export const PATH_SCOPE_ID_LIMIT = 300;

/**
 * How many folders the tree pane renders before it reports itself
 * incomplete. It is the page walk's own ceiling, so the pane is bounded by
 * the requests it may make and by nothing else: the id budget above is the
 * `IN` filter's, and the pane builds no filter.
 */
export const PATH_TREE_LIMIT = PATH_SCOPE_PAGE_LIMIT * PATH_SCOPE_LIMIT;

/**
 * Walk a folder lookup to completion, bounded by {@see PATH_SCOPE_PAGE_LIMIT}
 * pages and by `limit` folders ({@see PATH_SCOPE_ID_LIMIT} for a scope that
 * has to travel as an `IN`, {@see PATH_TREE_LIMIT} for the pane, which
 * builds no filter and is bounded by the page walk alone).
 *
 * One page cannot answer a subtree: `PATH_SCOPE_LIMIT` is the server's own
 * `maxLimit`, so a realm holding more folders than that would feed a short id
 * list into the collection's `IN` and drop rows out of the list with no error
 * and a plausible-looking total. Past either bound the caller is told rather
 * than narrowed, so the wrong answer is never served.
 */
export async function collectPathPages(
    load: (offset: number) => Promise<PathScopePage>,
    limit: number = PATH_SCOPE_ID_LIMIT,
) : Promise<{ data: Path[], truncated: boolean }> {
    const data : Path[] = [];

    for (let page = 0; page < PATH_SCOPE_PAGE_LIMIT; page += 1) {
        const response = await load(page * PATH_SCOPE_LIMIT);

        data.push(...response.data);

        const total = response.meta?.total ?? data.length;

        if (response.data.length === 0 || data.length >= total) {
            return {
                data,
                truncated: false,
            };
        }

        // more folders exist AND what is held already fills the caller's
        // budget, so the remaining pages would only build a filter that
        // cannot be sent
        if (data.length >= limit) {
            return {
                data,
                truncated: true,
            };
        }
    }

    return {
        data,
        truncated: true,
    };
}

/**
 * One folder per path: a path may exist globally and in the realm, and the
 * tree shows it once, as the folder of the realm.
 */
function mergePathTrees(paths: Path[]) : Path[] {
    const own = new Set(paths
        .filter((entry) => entry.realmId !== null)
        .map((entry) => entry.path));

    return paths.filter((entry) => entry.realmId !== null || !own.has(entry.path));
}

/**
 * The order of a paged folder walk. A path may exist globally and in the
 * realm, so `path` alone has ties and a row could fall between two pages.
 */
const PATH_WALK_SORTS = ['path', 'id'] as const;

/** How long to wait before looking at a busy collection again. */
const RELOAD_POLL_INTERVAL = 50;

/**
 * A reloader for ONE collection: reload it whenever its BASE query changed.
 * Each view owns its own, so a reload of one view never supersedes the
 * pending reload of another; within a view a newer query supersedes an
 * older one still waiting, so a stale folder never lands. `hold` abandons a
 * waiting reload while the view must not load (a folder still resolving).
 *
 * The collection reads that query on every load but does not watch the
 * prop, so a page that narrows its own query has to ask for the reload.
 * The ask is REFUSED while another load is in flight (`load` is a silent
 * no-op then), which is the ordinary case here: the scope settles while the
 * list is still fetching the rows it was mounted with. So the reload waits
 * for the collection to go idle and only then asks, rather than asking and
 * guessing afterwards whether it was taken.
 *
 * The wait is NOT capped, because a deadline is a way to answer a folder
 * with every row in the realm: whatever the ceiling, a first load slower
 * than it leaves the narrowed query unsent while the address bar and the
 * tree both say a folder is selected. It terminates on the two states that
 * exist instead — `load` clears `busy` in a `finally`, so a collection
 * that is busy becomes idle, and an unmounted page hands back no collection
 * at all.
 *
 * `pagination` names the page to load, read when the load is sent; the
 * first page by default.
 *
 * Resolves `true` only when a load ran and its result applied (a collection
 * without `loadApplied` counts a load that ran as applied). A reload that
 * was superseded, held or had no collection, and a load that failed or was
 * superseded, resolve `false`; none of them rejects.
 */
export function createCollectionReloader<T extends ObjectLiteral>(
    get: () => ReloadableCollection<T> | null,
    hold: () => boolean = () => false,
    pagination: () => { limit?: number, offset: number } = () => ({ offset: 0 }),
) : () => Promise<boolean> {
    let current = 0;

    return async () => {
        current += 1;

        const generation = current;

        for (;;) {
            if (generation !== current) {
                return false;
            }

            const collection = get();

            // No collection: the page is gone. A hold: a folder started
            // resolving while this reload waited, so its query would list the
            // unscoped rows, and the settled scope asks for a reload of its own.
            if (!collection || hold()) {
                return false;
            }

            if (!collection.busy) {
                // Never the retained offset: a narrowed set is shorter, so it
                // would ask for rows past its end.
                const input = { pagination: pagination() };

                if (collection.loadApplied) {
                    return collection.loadApplied(input);
                }

                await collection.load(input);

                return true;
            }

            await new Promise((resolve) => {
                setTimeout(resolve, RELOAD_POLL_INTERVAL);
            });
        }
    };
}

/**
 * The `?path=` value. An absent, empty or repeated parameter reads as no
 * scope: a folder is one value, and a page with two of them has no folder.
 * A path is stored in canonical form (lowercase, trimmed segments), so a
 * hand-typed `?path=Sales` is canonicalized before it is compared or sent:
 * otherwise it misses on a case-sensitive dialect and the "folder no longer
 * exists" notice stands over a folder that does (#3632).
 */
export function readPathScopeQuery(value: unknown) : string | null {
    if (typeof value !== 'string') {
        return null;
    }

    const path = value.trim().toLowerCase();

    return path.length > 0 ? path : null;
}

/**
 * Map a resolved folder scope onto the filter a page adds to its query.
 *
 * Without a scope the key is absent, so the page's own filters are
 * untouched. With one it is the resolved ids, and a scope that resolved to
 * nothing yields the EMPTY list rather than no key at all: rapiq encodes
 * that as `in(pathId)`, a constant false, so an unknown folder lists
 * nothing where a dropped key would list every row.
 *
 * A TRUNCATED subtree is the one case that contributes nothing: the ids are
 * known to be incomplete, so filtering by them would drop rows the visitor
 * asked to see. The unnarrowed list plus the page's notice is the honest
 * answer; a silently short one is not.
 */
export function buildPathScopeFilters(
    path: string | null,
    paths: Pick<Path, 'id'>[],
    truncated = false,
) : PathScopeFilters {
    if (!path || truncated) {
        return {};
    }

    return { pathId: paths.map((entry) => entry.id) };
}

/**
 * The filter the folder collection itself composes: the realm's folders,
 * narrowed to one subtree when the route names a folder.
 *
 * It is the other end of the crumbs {@see buildPathAncestors} builds, which
 * link an ancestor segment to `/paths?path=<prefix>`. The narrowing is a
 * condition over the derived `path` column, so it is one indexed lookup on
 * the folders table rather than a walk of the parent chain.
 *
 * The realm leg is always present, `null` included: a folder always belongs
 * to a realm, so binding `null` matches none of them, where dropping the
 * leg would list every realm's folders.
 */
export function buildPathCollectionFilters(
    path: string | null,
    realmId: string | null,
) : ICondition {
    const realm = eq('realmId', realmId);

    if (!path) {
        return realm;
    }

    return and(realm, buildPathScopeCondition(path));
}

/**
 * The folder a collection page is scoped to, read from and written to the
 * view's store (the route query in the admin console), so the selection
 * survives a reload and can be shared as a link.
 *
 * A scope is the folder AND everything below it, in the realm and globally
 * (the lists show global rows next to those of the realm), so it resolves through a
 * prefix lookup into the id list the page filters by. The lookup is one
 * request per folder change; the page reloads its collection when
 * {@see PathScope.filters} changes, since the collection reads its base
 * query per load but does not watch the prop.
 */
export function usePathScope(context: PathScopeContext) : PathScope {
    const { store } = context;
    const httpClient = injectHTTPClient();

    const enabled = () => toValue(context.enabled ?? true);

    // An actor that may not read folders has no scope: the parameter is
    // ignored rather than resolved, so the page lists everything it would
    // have listed anyway and asks for no folder.
    const path = computed(() => (enabled() ?
        readPathScopeQuery(readStoreValue(store.values.value, PATH_SCOPE_QUERY_KEY)) :
        null));
    const paths = ref<Path[]>([]);
    const options = ref<Path[]>([]);
    const optionsTruncated = ref<boolean>(false);
    const settled = () => toValue(context.settled ?? true);
    const resolving = ref<boolean>(false);
    const failed = ref<boolean>(false);
    const missing = ref<boolean>(false);
    const truncated = ref<boolean>(false);

    // A folder in the route is pending until the permission check has
    // settled too: `path` reads null while `enabled` is still at its
    // fail-closed default, which is indistinguishable from "no folder" and
    // would let the first load list every row. A check that settles
    // negative clears it, and the page then lists what it always would.
    const pending = computed(() => resolving.value || (
        !settled() &&
        readPathScopeQuery(readStoreValue(store.values.value, PATH_SCOPE_QUERY_KEY)) !== null
    ));

    // Two rapid selections leave two lookups in flight, and the slower one
    // must not overwrite the newer folder's ids. The pane gets the same
    // guard, so a realm change cannot leave the older realm's tree behind.
    let generation = 0;
    let optionsGeneration = 0;

    const loadOptions = async () => {
        const current = ++optionsGeneration;
        const realmId = toValue(context.realmId);

        if (!realmId || !enabled()) {
            options.value = [];
            optionsTruncated.value = false;

            return;
        }

        try {
            // Every folder, not one page: a tree is read by walking it
            // down, so a folder missing from the pane is a folder the
            // visitor cannot reach at all, where a dropdown merely showed
            // fewer entries.
            const collected = await collectPathPages(
                (offset) => httpClient.path.getMany(defineQuery<Path>({
                    filters: { realmId: [realmId, null] },
                    sorts: [...PATH_WALK_SORTS],
                    pagination: {
                        limit: PATH_SCOPE_LIMIT,
                        offset,
                    },
                })),
                PATH_TREE_LIMIT,
            );

            if (current !== optionsGeneration) {
                return;
            }

            options.value = mergePathTrees(collected.data);
            optionsTruncated.value = collected.truncated;
        } catch {
            if (current !== optionsGeneration) {
                return;
            }

            // The control degrades to the unscoped entry. A folder list
            // that could not be read must not take the page down with it.
            options.value = [];
            optionsTruncated.value = false;
        }
    };

    const resolve = async () => {
        const current = ++generation;
        const { value } = path;
        const realmId = toValue(context.realmId);

        if (!value) {
            // no folder in the route: the page is unscoped, which is a
            // settled answer rather than a pending one
            resolving.value = false;
            failed.value = false;
            missing.value = false;
            truncated.value = false;
            paths.value = [];

            return;
        }

        if (!realmId) {
            // Defensive rather than ordinary: the routing guard awaits
            // `store.resolve()` before a page mounts and the session commit
            // writes the managed realm synchronously, so a mounted page
            // knows its realm. A realm missing anyway leaves the scope
            // UNRESOLVED rather than empty, since the empty id list is a
            // constant-false filter and the load taken in that window would
            // list nothing. The watcher re-runs when the realm arrives.
            resolving.value = true;

            return;
        }

        // a notice about the previous lookup must not stand over this one
        resolving.value = true;
        failed.value = false;
        missing.value = false;

        let resolved : Path[];
        let overflowed = false;
        let failure = false;

        try {
            const collected = await collectPathPages((offset) => httpClient.path.getMany(defineQuery<Path>({
                filters: and(inArray('realmId', [realmId, null]), buildPathScopeCondition(value)),
                sorts: [...PATH_WALK_SORTS],
                pagination: {
                    limit: PATH_SCOPE_LIMIT,
                    offset,
                },
            })));

            resolved = collected.data;
            overflowed = collected.truncated;
        } catch {
            // A lookup that failed reaches no folder, which lists nothing.
            // Falling back to the unscoped list would show rows the visitor
            // asked to be shielded from.
            resolved = [];
            failure = true;
        }

        if (current !== generation) {
            return;
        }

        // The pending flag clears BEFORE the ids land, so the page's reload
        // watcher sees a settled scope whatever order it runs in. The ids
        // are always a fresh array, so that watcher fires on every outcome:
        // a lookup that answered nothing still has to let the list load.
        resolving.value = false;
        failed.value = failure;
        // A subtree lookup always carries the folder itself, so an answer
        // without it names a folder that is gone.
        missing.value = !failure && resolved.every((entry) => entry.path !== value);
        truncated.value = overflowed;
        paths.value = resolved;
    };

    // `enabled` is a permission check, which starts fail-closed and settles
    // asynchronously, so both passes rerun when it flips.
    watch([() => toValue(context.realmId), enabled], () => {
        loadOptions();
    }, { immediate: true });

    watch([path, () => toValue(context.realmId)], () => {
        resolve();
    }, { immediate: true });

    const select = (value: string | null) => {
        store.set({ [PATH_SCOPE_QUERY_KEY]: value });
    };

    return {
        path,
        options,
        optionsTruncated,
        pending,
        failed,
        missing,
        retry: () => {
            resolve();
        },
        truncated,
        // A scope still being resolved contributes NOTHING, where a scope
        // that resolved to nothing contributes the empty id list. The two
        // look alike and are opposites: the empty list is a constant-false
        // filter, so publishing it before the lookup has answered would
        // make every load taken in that window list nothing, and the page
        // holds its own load while `pending` is set anyway.
        filters: computed(() => (pending.value ?
            {} :
            buildPathScopeFilters(path.value, paths.value, truncated.value))),
        select,
    };
}
