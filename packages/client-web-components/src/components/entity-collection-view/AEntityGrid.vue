<script setup lang="ts" generic="Row extends ObjectLiteral">
/**
 * The grid presentation of an {@link AEntityCollectionView}, for its `body`
 * slot: one card per row of the page, drawn by the `item` slot with the row
 * and the page's `deleted` and `updated` callbacks and `reload`. A grid has
 * no column headers, so the sort chips name the order.
 */
import type { ObjectLiteral } from '@authup/kit';
import type { TableColumn } from '@vuecs/table';
import type { VNode } from 'vue';
import type { EntityCollectionView } from '../../composables/entity-collection-view/index.ts';
import AEntityCollectionSort from './AEntityCollectionSort.vue';
import type { EntityCollectionPage } from './types.ts';

defineProps<{
    view: EntityCollectionView<string, Record<string, unknown>>,
    page: EntityCollectionPage<Row>,
    /** The columns the sort chips name and offer. */
    columns: TableColumn<Row>[],
}>();

defineSlots<{
    item: (props: Omit<EntityCollectionPage<Row>, 'data' | 'busy'> & {
        row: Row,
        index: number,
    }) => VNode[],
}>();
</script>
<template>
    <AEntityCollectionSort
        :view="view"
        :columns="columns"
    />
    <ul
        class="a-entity-grid"
        :aria-busy="page.busy"
        data-entity-grid
    >
        <li
            v-for="(row, index) in page.data"
            :key="row.id ?? index"
            class="a-entity-grid-item"
        >
            <slot
                name="item"
                :row="row"
                :index="index"
                :deleted="page.deleted"
                :updated="page.updated"
                :reload="page.reload"
            />
        </li>
    </ul>
</template>
