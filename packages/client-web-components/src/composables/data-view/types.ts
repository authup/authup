/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { StoreParamValue } from '@vuecs/core';
import type { FilterState, FilterStateSchema, FilterStore } from '@vuecs/filters';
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

/**
 * The filter keys a view reads from its store: a list (every value the raw
 * store string) or a schema with a `storeParam` per key (typed values).
 */
export type EntityDataViewFilters = readonly string[] | FilterStateSchema;

/** The filter keys of {@link EntityDataViewFilters}. */
export type EntityDataViewFilterKey<F extends EntityDataViewFilters> = F extends readonly (infer K)[] ?
    K & string :
    keyof F & string;

/** The value per filter key of {@link EntityDataViewFilters}. */
export type EntityDataViewFilterValues<F extends EntityDataViewFilters> = F extends readonly string[] ?
    Record<EntityDataViewFilterKey<F>, string> :
    { [P in keyof F & string]: StoreParamValue<F[P]> };

export type EntityDataViewOptions<F extends EntityDataViewFilters> = {
    /** The filter keys the view reads from its store. */
    filters: F,
    sort: EntityDataViewSortOptions,
    /** Scope the view to a folder (`?path=`), for entities filed in paths. */
    pathScope?: Omit<PathScopeContext, 'store'>,
};

export type EntityDataView<
    K extends string,
    V extends Record<K, unknown> = Record<K, string>,
> = {
    /** The view's store; a write of any key but the page returns to page 1. */
    store: FilterStore,
    /** The page (`?page=`) over the same store. */
    pagination: PaginationState,
    filter: FilterState<K, V>,
    /** Whether the selected controls narrow the collection. */
    collectionFiltered?: ComputedRef<boolean>,
    /** The table's `v-model:sort`. */
    sort: WritableComputedRef<TableSortState>,
    /** The same order as rapiq sorts, for the view's query. */
    sorts: ComputedRef<Record<string, 'ASC' | 'DESC'>>,
    multiSort: boolean,
    pathScope?: PathScope,
    /** True while the view must not load (a folder is still resolving). */
    pending: ComputedRef<boolean>,
};
