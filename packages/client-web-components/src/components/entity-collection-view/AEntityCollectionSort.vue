<script setup lang="ts" generic="Row extends ObjectLiteral">
/**
 * The sort chips of an {@link AEntityCollectionView}: the keys its page is
 * sorted by, in order, over the view's sort. A presentation without sort
 * controls of its own (a grid) shows it always, a table only for several
 * keys at once.
 */
import type { ObjectLiteral } from '@authup/kit';
import { extend } from '@vuecs/core';
import type { TableColumn, TableSortState } from '@vuecs/table';
import { VCTableSortIndicators } from '@vuecs/table';
import { computed } from 'vue';
import type { EntityCollectionView } from '../../composables/entity-collection-view/index.ts';

const props = defineProps<{
    view: EntityCollectionView<string, Record<string, unknown>>,
    /** The columns the chips name and offer; only sortable ones are offered. */
    columns: TableColumn<Row>[],
}>();

const { sort } = props.view;

// The view must sort: the chip bar may reorder, flip and drop keys, but
// never drop the last one (it offers no clear, and the last chip has no
// remove button).
const setSort = (next: TableSortState) => {
    if (next.length === 0) {
        return;
    }

    sort.value = next;
};

const themeClass = computed(() => (sort.value.length > 1 ?
    undefined :
    { chipRemove: 'hidden', chipToggle: extend('rounded-r-full') }));
</script>
<template>
    <VCTableSortIndicators
        :sort="sort"
        :columns="columns"
        :max-sort-keys="view.multiSort ? undefined : 1"
        hide-clear
        :theme-class="themeClass"
        class="mb-2"
        data-sort-indicators
        @update:sort="setSort"
    />
</template>
