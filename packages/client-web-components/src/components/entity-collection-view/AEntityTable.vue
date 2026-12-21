<script setup lang="ts" generic="Row extends ObjectLiteral">
/**
 * The table presentation of an {@link AEntityCollectionView}, for its `body` slot: a
 * sortable table over the page, with the sort chips when several keys sort
 * at once. `cell-*` slots reach the table with the row, the page's
 * `deleted` and `updated` callbacks and `reload`.
 *
 * A generic `<script setup>`: only a generic component types its rows for
 * any entity. It can not sit in an Options-API `components: {}`, so its
 * callers are `<script setup>` too.
 */
import type { ObjectLiteral } from '@authup/kit';
import type { TableCellSlotProps, TableColumn, TableSortState } from '@vuecs/table';
import { VCTable } from '@vuecs/table';
import type { VNode } from 'vue';
import { useSlots } from 'vue';
import type { EntityCollectionView } from '../../composables/entity-collection-view/index.ts';
import AEntityCollectionSort from './AEntityCollectionSort.vue';
import type { EntityCollectionPage } from './types.ts';

const props = defineProps<{
    /** The view whose sort the table reads and writes. */
    view: EntityCollectionView<string, Record<string, unknown>>,
    page: EntityCollectionPage<Row>,
    columns: TableColumn<Row>[],
}>();

defineSlots<{
    [name: `cell-${string}`]: (props: TableCellSlotProps<Row> & Omit<EntityCollectionPage<Row>, 'data' | 'busy'>) => VNode[],
}>();

const slots = useSlots();

// A function, not a computed: `slots` is not reactive, so a computed would
// never pick up a cell slot the parent adds later.
const cellSlots = () => Object.keys(slots).filter((name): name is `cell-${string}` => name.startsWith('cell-'));

const { sort } = props.view;

const setSort = (next: TableSortState) => {
    sort.value = next;
};
</script>
<template>
    <AEntityCollectionSort
        v-if="view.multiSort"
        :view="view"
        :columns="columns"
    />
    <VCTable
        :sort="sort"
        :data="page.data"
        must-sort
        :multi-sort="view.multiSort"
        :columns="columns"
        :busy="page.busy"
        @update:sort="setSort"
    >
        <template #sort-indicator="{ glyph, index }">
            {{ glyph }}<sup
                v-if="view.multiSort"
                data-sort-precedence
            >{{ index }}</sup>
        </template>
        <template
            v-for="name in cellSlots()"
            :key="name"
            #[name]="cell"
        >
            <slot
                :name="name"
                v-bind="cell"
                :deleted="page.deleted"
                :updated="page.updated"
                :reload="page.reload"
            />
        </template>
    </VCTable>
</template>
