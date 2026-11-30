/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ObjectLiteral } from '@authup/kit';
import type { TableColumn, TableSortState } from '@vuecs/table';
import type { ComputedRef, WritableComputedRef } from 'vue';
import { computed } from 'vue';
import { useFilterQuery } from './filter-query.ts';

/** The route key a table's sort travels in, apart from the filters. */
export const TABLE_SORT_QUERY_KEY = 'sort';

export type TableSortOptions = {
    /**
     * The keys the entity's sort schema allows (server-core
     * `core/entities/<entity>/schema.ts`). Anything else in the route is
     * dropped rather than sent, since the server would drop it too.
     */
    allowed: readonly string[],
    /** The order the page lists in when the route names none. */
    fallback: TableSortState,
    /**
     * Several keys at once. Off for the unbounded tables, whose schemas
     * accept only a sequence one index serves.
     */
    multiple?: boolean,
};

export type TableSort = {
    /** The table's `v-model:sort`. */
    state: WritableComputedRef<TableSortState>,
    /** The same order as rapiq sorts, for the page's query. */
    sorts: ComputedRef<Record<string, 'ASC' | 'DESC'>>,
    /** One string per order, to watch for a reload. */
    fingerprint: ComputedRef<string>,
};

/** `-createdAt,name` as sort descriptors, keeping allowed keys only, once each. */
export function parseTableSort(value: string, allowed: readonly string[]) : TableSortState {
    const output : TableSortState = [];

    for (const part of value.split(',')) {
        const raw = part.trim();
        const key = raw.startsWith('-') ? raw.slice(1) : raw;

        const repeated = output.some((item) => item.key === key);

        if (repeated || !key || !allowed.includes(key)) {
            continue;
        }

        output.push({ key, direction: raw.startsWith('-') ? 'desc' : 'asc' });
    }

    return output;
}

export function serializeTableSort(state: TableSortState) : string {
    return state
        .map((item) => (item.direction === 'desc' ? `-${item.key}` : item.key))
        .join(',');
}

/**
 * A table's column order, read from and written to the route. Clearing
 * every column falls back to the page's own order rather than to none, so
 * a list never comes back in storage order.
 */
export function useTableSort(options: TableSortOptions) : TableSort {
    const query = useFilterQuery([TABLE_SORT_QUERY_KEY]);

    const state = computed<TableSortState>({
        get: () => {
            const parsed = parseTableSort(query.values.value[TABLE_SORT_QUERY_KEY], options.allowed);
            const limited = options.multiple ? parsed : parsed.slice(0, 1);

            return limited.length > 0 ? limited : options.fallback;
        },
        set: (value) => {
            const limited = options.multiple ? value : value.slice(0, 1);
            const serialized = serializeTableSort(limited);

            query.set({ [TABLE_SORT_QUERY_KEY]: serialized === serializeTableSort(options.fallback) ? '' : serialized });
        },
    });

    const sorts = computed(() => {
        const output : Record<string, 'ASC' | 'DESC'> = {};

        for (const item of state.value) {
            output[item.key] = item.direction === 'desc' ? 'DESC' : 'ASC';
        }

        return output;
    });

    return {
        state,
        sorts,
        fingerprint: computed(() => serializeTableSort(state.value)),
    };
}

/** Mark the columns the schema can sort by as sortable. */
export function withSortableColumns<T extends ObjectLiteral>(
    columns: TableColumn<T>[],
    allowed: readonly string[],
) : TableColumn<T>[] {
    return columns.map((column) => (allowed.includes(String(column.key)) ?
        { ...column, sortable: true } :
        column));
}
