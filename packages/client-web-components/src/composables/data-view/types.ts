/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { FilterState, FilterStore } from '@vuecs/filters';
import type { PaginationState } from '@vuecs/pagination';
import type { TableSortState } from '@vuecs/table';
import type { ComputedRef, WritableComputedRef } from 'vue';
import type { PathScope, PathScopeContext } from '../path-scope/index.ts';

export type EntityDataViewSortOptions = {
    /**
     * The keys the entity's sort schema allows (server-core
     * `core/entities/<entity>/schema.ts`). Anything else in the store is
     * dropped rather than sent, since the server would drop it too.
     */
    allowed: readonly string[],
    /** The order the view lists in when the store names none. */
    fallback?: TableSortState,
    /**
     * Several keys at once. Off for the unbounded tables, whose schemas
     * accept only a sequence one index serves.
     */
    multiple?: boolean,
};

export type EntityDataViewOptions<K extends string> = {
    /** The filter keys the view reads from its store. */
    filters: readonly K[],
    sort: EntityDataViewSortOptions,
    /** Scope the view to a folder (`?path=`), for entities filed in paths. */
    pathScope?: Omit<PathScopeContext, 'store'>,
};

export type EntityDataView<K extends string> = {
    /** The view's store; a write of any key but the page returns to page 1. */
    store: FilterStore,
    /** The page (`?page=`) over the same store. */
    pagination: PaginationState,
    filter: FilterState<K>,
    /** The table's `v-model:sort`. */
    sort: WritableComputedRef<TableSortState>,
    /** The same order as rapiq sorts, for the view's query. */
    sorts: ComputedRef<Record<string, 'ASC' | 'DESC'>>,
    multiSort: boolean,
    pathScope?: PathScope,
    /** True while the view must not load (a folder is still resolving). */
    pending: ComputedRef<boolean>,
};
