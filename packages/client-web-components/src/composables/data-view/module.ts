/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { FilterState, FilterStateSchema, FilterStore } from '@vuecs/filters';
import { createMemoryFilterStore, useFilterState } from '@vuecs/filters';
import { usePaginationState } from '@vuecs/pagination';
import type { TableSortState } from '@vuecs/table';
import { useTableSortState } from '@vuecs/table';
import type { App, InjectionKey } from 'vue';
import {
    computed,
    hasInjectionContext,
    inject,
    provide,
} from 'vue';
import { PATH_SCOPE_QUERY_KEY, usePathScope } from '../path-scope/index.ts';
import type {
    EntityDataView,
    EntityDataViewFilterKey,
    EntityDataViewFilterValues,
    EntityDataViewFilters,
    EntityDataViewOptions,
} from './types.ts';

const DATA_VIEW_STORE_KEY : InjectionKey<FilterStore> = Symbol.for('AuthupDataViewStore');

/** The rows of one page, the collection manager's own default. */
export const DATA_VIEW_PAGE_LIMIT = 10;

/**
 * Where the data views below (or of the whole app) keep their filters, sort
 * and folder. The admin console provides the route query, so a view can be
 * shared as a link; a host that owns its URL provides nothing, and every
 * view keeps its state in memory.
 */
export function provideDataViewStore(store: FilterStore, app?: App) : void {
    if (app) {
        app.provide(DATA_VIEW_STORE_KEY, store);

        return;
    }

    provide(DATA_VIEW_STORE_KEY, store);
}

export function injectDataViewStore() : FilterStore {
    const store = hasInjectionContext() ?
        inject(DATA_VIEW_STORE_KEY, undefined) :
        undefined;

    return store ?? createMemoryFilterStore();
}

function isFilterKeyList(input: EntityDataViewFilters) : input is readonly string[] {
    return Array.isArray(input);
}

export function toQuerySorts(state: TableSortState) : Record<string, 'ASC' | 'DESC'> {
    const output : Record<string, 'ASC' | 'DESC'> = {};

    for (const descriptor of state) {
        output[descriptor.key] = descriptor.direction === 'desc' ? 'DESC' : 'ASC';
    }

    return output;
}

/**
 * The state of one entity data view: its filters, its table sort and,
 * optionally, its folder scope, all kept in one store so that no write
 * drops another's keys.
 */
export function useEntityDataView<const K extends string>(
    options: EntityDataViewOptions<readonly K[]>,
    source?: FilterStore,
) : EntityDataView<K>;
export function useEntityDataView<const S extends FilterStateSchema>(
    options: EntityDataViewOptions<S>,
    source?: FilterStore,
) : EntityDataView<EntityDataViewFilterKey<S>, EntityDataViewFilterValues<S>>;
export function useEntityDataView(
    options: EntityDataViewOptions<EntityDataViewFilters>,
    source: FilterStore = injectDataViewStore(),
) : EntityDataView<string, Record<string, unknown>> {
    // Every write below goes through the pagination's store, so a changed
    // filter, sort or folder returns to page 1 in the same write.
    const pagination = usePaginationState(source, { limit: DATA_VIEW_PAGE_LIMIT });
    const { store } = pagination;

    const pathScope = options.pathScope ?
        usePathScope({ ...options.pathScope, store }) :
        undefined;

    // The folder is written by the scope; naming it here lets reset clear it
    // too and count it as an active filter.
    const filterOptions = { extra: pathScope ? [PATH_SCOPE_QUERY_KEY] : [] };
    // The two overloads of useFilterState, one per form of the keys.
    const filter : FilterState<string, Record<string, unknown>> = isFilterKeyList(options.filters) ?
        useFilterState(store, options.filters, filterOptions) :
        useFilterState(store, options.filters, filterOptions);

    // A selected search field can be reset, but without a term it
    // does not narrow the list. Keep the panel's reset state separate.
    const keys = isFilterKeyList(options.filters) ? options.filters : Object.keys(options.filters);
    const collectionFiltered = keys.includes('in') ?
        useFilterState(store, keys.filter((key) => key !== 'in'), filterOptions).active :
        filter.active;

    const { state } = useTableSortState(store, {
        allowed: options.sort.allowed,
        fallback: options.sort.fallback ?? [],
        multiple: options.sort.multiple,
    });

    return {
        store,
        pagination,
        filter,
        collectionFiltered,
        sort: state,
        sorts: computed(() => toQuerySorts(state.value)),
        multiSort: !!options.sort.multiple,
        pathScope,
        pending: computed(() => !!pathScope && pathScope.pending.value),
    };
}
