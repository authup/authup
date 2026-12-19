<script lang="ts">
import type { ObjectLiteral } from '@authup/kit';
import { useTranslations } from '@authup/client-web-kit';
import { APagination } from '../utility/pagination/APagination.ts';
import { TranslatorTranslationActionKey, TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { VCButton } from '@vuecs/button';
import { extend } from '@vuecs/core';
import { VCAlert } from '@vuecs/elements';
import type { FilterLayoutPlacement } from '@vuecs/filters';
import { VCFilterLayout, VCFilterPanel } from '@vuecs/filters';
import type { TableColumn, TableSortState } from '@vuecs/table';
import { VCTableSortIndicators } from '@vuecs/table';
import type { Component, PropType } from 'vue';
import {
    computed,
    defineComponent,
    nextTick,
    onMounted,
    ref,
    watch,
} from 'vue';
import type { EntityDataView } from '../../composables/data-view/index.ts';
import type { ReloadableCollection } from '../../composables/path-scope/index.ts';
import { createCollectionReloader } from '../../composables/path-scope/index.ts';

/**
 * An entity collection with a sortable table and a filter panel, over the
 * state of {@link useEntityDataView}. The view's own component (`AUsers`,
 * ...) loads the rows; `cell-*` slots reach the table with the row, the
 * list's `deleted` callback and `reload`, which reads the current page again.
 */
export default defineComponent({
    components: {
        APagination,
        VCAlert,
        VCButton,
        VCFilterLayout,
        VCFilterPanel,
        VCTableSortIndicators,
    },
    props: {
        view: {
            type: Object as PropType<EntityDataView<string, Record<string, unknown>>>,
            required: true,
        },
        /** The kit collection component that loads the rows. */
        component: {
            type: Object as PropType<Component>,
            required: true,
        },
        query: {
            type: Object as PropType<ObjectLiteral>,
            required: true,
        },
        columns: {
            // `never` rows: any entity's columns are assignable, since a column only
            // ever reads its own row type.
            type: Array as PropType<TableColumn<never>[]>,
            required: true,
        },
        placement: {
            type: String as PropType<FilterLayoutPlacement>,
            default: 'right',
        },
        /**
         * Live socket inserts and updates. A view with a locked filter turns
         * them off, since a socket event is not checked against its query.
         */
        realtime: {
            type: Boolean,
            default: true,
        },
    },
    emits: ['deleted', 'failed'],
    setup(props, { emit, slots }) {
        const collection = ref<ReloadableCollection | null>(null);
        const { pagination, sort } = props.view;

        const requestLoad = createCollectionReloader(
            () => collection.value,
            () => props.view.pending.value,
            () => ({ limit: pagination.limit.value, offset: pagination.offset.value }),
        );

        // The first load is owed while a folder resolves or a page named in
        // the URL waits for it: the collection does not load on setup then,
        // so the list does not load page 1 and jump.
        let owed = props.view.pending.value || pagination.page.value > 1;

        // The footer clamps the page against the total of the rows it shows.
        // While a folder resolves, those rows belong to the previous scope, so
        // a page the new folder holds would be clamped against the old total.
        // Clamping is off from the start of a pending phase until a load
        // issued after it has supplied the new total; turning it back on
        // re-checks the page against that total. A load that failed or was
        // superseded supplied none, so it leaves clamping off.
        const clampable = ref(!owed);

        watch(() => props.view.pending.value, (pending) => {
            if (pending) {
                clampable.value = false;
            }
        }, { flush: 'sync' });

        let reloads = 0;

        const load = async () => {
            reloads += 1;

            const id = reloads;

            const applied = await requestLoad();

            if (applied && id === reloads && !props.view.pending.value) {
                clampable.value = true;
            }
        };

        const settle = () => {
            if (!owed || props.view.pending.value) {
                return;
            }

            owed = false;
            void load();
        };

        onMounted(settle);

        // A folder that settles without changing the query (read denied, a
        // truncated tree) still owes the list its first load. After the
        // tick, so the watch below goes first when the query moved.
        watch(() => props.view.pending.value, () => {
            void nextTick(settle);
        });

        // Store writes, counted: a query that changes with none narrows from
        // outside the store (the realm switcher, a reactive base filter).
        let storeChanges = 0;
        let storeChangesSeen = 0;

        watch(props.view.store.values, () => {
            storeChanges += 1;
        }, { deep: true, flush: 'sync' });

        // The collection reads its `query` prop on every load but does not
        // watch it, so a changed filter, sort, folder or page asks for the
        // load. A filter, sort or folder write clears the page in the same
        // write (`usePaginationState`), so both arrive in one flush. POST
        // flush: the prop is updated only once this component re-rendered,
        // and a pre-flush load would send the previous query. A folder still
        // resolving holds the load, so the list is not emptied and refilled
        // on every selection.
        watch([() => props.query, pagination.page], () => {
            // A folder still resolving holds the store's writes unseen: the
            // query its lookup settles into belongs to the write that started
            // it (back / forward to another folder and its page).
            if (props.view.pending.value) {
                return;
            }

            const outside = storeChanges === storeChangesSeen;

            storeChangesSeen = storeChanges;

            if (owed) {
                settle();

                return;
            }

            // A narrowing from outside lists from page 1 too; the page
            // write runs this watch again, which loads.
            if (outside && pagination.page.value > 1) {
                void pagination.set(1);

                return;
            }

            void load();
        }, { flush: 'post' });

        // A function, not a computed: `slots` is not reactive, so a computed
        // would never pick up a cell slot the parent adds later.
        const cellSlots = () => Object.keys(slots).filter((name) => name.startsWith('cell-'));

        // The table must sort: the chip bar may reorder, flip and drop keys,
        // but never drop the last one (it offers no clear, and the last
        // chip has no remove button).
        const setSortFromIndicators = (next: TableSortState) => {
            if (next.length === 0) {
                return;
            }

            sort.value = next;
        };

        const indicatorsThemeClass = computed(() => (sort.value.length > 1 ?
            undefined :
            { chipRemove: 'hidden', chipToggle: extend('rounded-r-full') }));

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PATH_SCOPE_TRUNCATED },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PATH_SCOPE_FAILED },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PATH_SCOPE_MISSING },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.RETRY },
        ]);

        return {
            cellSlots,
            clampable,
            collection,
            handleDeleted: (entity: ObjectLiteral) => emit('deleted', entity),
            handleFailed: (error: Error) => emit('failed', error),
            pathScope: props.view.pathScope,
            // Selecting a search field alone activates the panel without narrowing the query.
            hasActiveFilters: props.view.filter.active,
            hasAppliedFilters: props.view.hasAppliedFilters ?? props.view.filter.active,
            filterReset: props.view.filter.reset,
            pending: props.view.pending,
            indicatorsThemeClass,
            setSortFromIndicators,
            sort,
            loadOnSetup: () => !owed,
            pagination,
            reload: load,
            translations,
        };
    },
});
</script>
<template>
    <VCFilterLayout :placement="placement">
        <component
            :is="component"
            ref="collection"
            :query="query"
            :has-applied-filters="hasAppliedFilters"
            :body="{tag: 'div'}"
            :footer="true"
            :load-on-setup="loadOnSetup()"
            :realtime="realtime"
            :reload="reload"
            @deleted="handleDeleted"
            @failed="handleFailed"
        >
            <template #header="headerProps">
                <slot
                    name="header"
                    v-bind="headerProps"
                />
                <template v-if="pathScope">
                    <VCAlert
                        v-if="pathScope.truncated.value"
                        color="warning"
                        variant="soft"
                        class="mt-2"
                    >
                        {{ translations.pathScopeTruncated }}
                    </VCAlert>
                    <!-- fail-closed: both list nothing, so the view says why
                         rather than let it read as an empty folder -->
                    <VCAlert
                        v-if="pathScope.failed.value"
                        color="error"
                        variant="soft"
                        align="center"
                        class="mt-2"
                    >
                        {{ translations.pathScopeFailed }}
                        <template #actions>
                            <VCButton
                                size="sm"
                                color="error"
                                variant="outline"
                                @click="pathScope.retry"
                            >
                                {{ translations.retry }}
                            </VCButton>
                        </template>
                    </VCAlert>
                    <VCAlert
                        v-else-if="pathScope.missing.value"
                        color="warning"
                        variant="soft"
                        class="mt-2"
                    >
                        {{ translations.pathScopeMissing }}
                    </VCAlert>
                </template>
            </template>
            <template #footer="props">
                <APagination
                    :busy="props.busy"
                    :meta="props.meta"
                    :clamp-page="clampable"
                    :state="pagination"
                />
            </template>
            <template #body="props">
                <VCTableSortIndicators
                    v-if="view.multiSort"
                    :sort="sort"
                    :columns="columns"
                    hide-clear
                    :theme-class="indicatorsThemeClass"
                    class="mb-2"
                    data-sort-indicators
                    @update:sort="setSortFromIndicators"
                />
                <VCTable
                    v-model:sort="sort"
                    :data="props.data"
                    must-sort
                    :multi-sort="view.multiSort"
                    :columns="columns"
                    :busy="props.busy"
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
                            :deleted="props.deleted"
                            :updated="props.updated"
                            :reload="reload"
                        />
                    </template>
                </VCTable>
            </template>
        </component>
        <template
            v-if="placement !== 'none'"
            #filters
        >
            <VCFilterPanel
                :active="hasActiveFilters"
                @reset="filterReset"
            >
                <slot name="filters" />
            </VCFilterPanel>
        </template>
    </VCFilterLayout>
</template>
