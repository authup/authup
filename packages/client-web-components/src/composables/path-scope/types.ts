/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityListQueryInput } from '@authup/client-web-kit';
import type { ListLoadFn } from '../../components/utility/entity/collection/types.ts';
import type { Path } from '@authup/core-kit';
import type { ObjectLiteral } from '@authup/kit';
import type { FilterStore } from '@vuecs/filters';
import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue';

/** The filter a folder scope contributes to a collection page's query. */
export type PathScopeFilters = {
    pathId?: string[]
};

/** One page of a folder lookup, as the collection response carries it. */
export type PathScopePage = {
    data: Path[],
    meta?: { total?: number }
};

/** The part of a collection's exposed surface a reload needs. */
export type ReloadableCollection<T extends ObjectLiteral = ObjectLiteral> = {
    load: ListLoadFn<EntityListQueryInput<T>>,
    /**
     * `load`, resolving whether its result applied (an entity collection
     * exposes it); without it a load that ran counts as applied.
     */
    loadApplied?: (input?: EntityListQueryInput<T>) => Promise<boolean>,
    busy?: boolean
};

export type PathScopeContext = {
    /** Where the folder is kept (`?path=` in the admin console). */
    store: FilterStore,
    /** The realm whose folders are offered and resolved, next to the global ones. */
    realmId?: MaybeRefOrGetter<string | undefined>,
    /**
     * Whether the actor may read folders at all. A page gates this on
     * `PATH_READ`: without it there is no folder to scope by, so the scope
     * reads as absent and no folder request is made.
     */
    enabled?: MaybeRefOrGetter<boolean>,
    /**
     * Whether `enabled` is the settled verdict rather than the permission
     * check's fail-closed default. While it is not, a folder in the route
     * reads as pending, so a deep link holds its first load instead of
     * listing every row for one request (#3632).
     */
    settled?: MaybeRefOrGetter<boolean>
};

export type PathScope = {
    /** The selected folder's full path, or null while the page is unscoped. */
    path: ComputedRef<string | null>,
    /**
     * The realm's and the global folders. A path existing in both is listed
     * twice; the tree renders it as one node.
     */
    options: Ref<Path[]>,
    /**
     * True when there are more folders than {@see PATH_TREE_LIMIT}.
     * The pane then shows a prefix of the tree, so the page has to say that
     * a folder may be missing rather than let it read as absent.
     */
    optionsTruncated: Ref<boolean>,
    /**
     * True while the folder named by the route is being resolved, or while
     * the permission check that decides whether it is resolved at all has
     * not settled yet.
     */
    pending: ComputedRef<boolean>,
    /**
     * True when the folder lookup failed. The scope then lists nothing
     * (fail-closed), so the page has to say why rather than let it read as
     * an empty folder, and can offer {@see PathScope.retry}.
     */
    failed: Ref<boolean>,
    /**
     * True when the lookup answered but the named folder does not exist
     * (renamed, moved or deleted since the link was made). It lists nothing
     * as well, for the same reason.
     */
    missing: Ref<boolean>,
    /** Repeat the folder lookup, the answer to a failed one. */
    retry: () => void,
    /**
     * True when the subtree outgrew {@see PATH_SCOPE_PAGE_LIMIT} pages. The
     * scope then narrows NOTHING, so a page that renders the list has to say
     * why it is showing every row.
     */
    truncated: Ref<boolean>,
    /** The `pathId` filter the page spreads into its own query. */
    filters: ComputedRef<PathScopeFilters>,
    /** Write the folder into the store, or clear it with `null`. */
    select: (path: string | null) => void
};
