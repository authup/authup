/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TableSortState } from '@vuecs/table';
import type { ComputedRef, WritableComputedRef } from 'vue';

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
};
