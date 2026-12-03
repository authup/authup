<script lang="ts">
import type { ObjectLiteral } from '@authup/kit';
import { useTranslations } from '@authup/client-web-kit';
import { APagination } from '../utility/pagination/APagination.ts';
import { TranslatorTranslationActionKey, TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { VCButton } from '@vuecs/button';
import { VCAlert } from '@vuecs/elements';
import type { FilterLayoutPlacement } from '@vuecs/filters';
import { VCFilterLayout, VCFilterPanel } from '@vuecs/filters';
import type { TableColumn } from '@vuecs/table';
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
import {
    DATA_VIEW_PAGE_KEY,
    DATA_VIEW_PAGE_LIMIT,
    readDataViewPage,
    writeDataViewPage,
} from '../../composables/data-view/index.ts';
import type { ReloadableCollection } from '../../composables/path-scope/index.ts';
import { createCollectionReloader } from '../../composables/path-scope/index.ts';

/**
 * An entity collection with a sortable table and a filter panel, over the
 * state of {@link useEntityDataView}. The view's own component (`AUsers`,
 * ...) loads the rows; `cell-*` slots reach the table with the row and the
 * list's `deleted` callback.
 */
export default defineComponent({
    components: {
        APagination,
        VCAlert,
        VCButton,
        VCFilterLayout,
        VCFilterPanel,
    },
    props: {
        view: {
            type: Object as PropType<EntityDataView<string>>,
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
        const reload = createCollectionReloader(
            () => collection.value,
            () => props.view.pending.value,
        );

        // Upstream: tada5hi/vuecs#1848 (the page state below, until vuecs
        // ships one over a FilterStore)
        const { store } = props.view;
        const page = computed(() => readDataViewPage(store.values.value[DATA_VIEW_PAGE_KEY]));

        // The store's values but the page. A query change with these equal
        // and the page moved is a page turn, not a narrowing: a view's query
        // recomputes on every store write, and one taking the time when it
        // is composed (expiring sessions) differs on every recompute.
        const signature = () => {
            const values = store.values.value;

            return JSON.stringify(Object.keys(values)
                .filter((key) => key !== DATA_VIEW_PAGE_KEY)
                .sort()
                .map((key) => [key, values[key]]));
        };

        // The page the list shows, so a store write the list caused itself
        // (a footer click, a reset) loads nothing twice.
        let shown = 1;
        // The first load is owed while a folder resolves or a page named in
        // the URL waits for it: the collection does not load on setup then,
        // so the list does not load page 1 and jump.
        let owed = props.view.pending.value || page.value > 1;

        const loadPage = (next: number) => {
            shown = next;
            owed = false;

            return collection.value?.load({
                pagination: {
                    limit: DATA_VIEW_PAGE_LIMIT,
                    offset: (next - 1) * DATA_VIEW_PAGE_LIMIT,
                },
            });
        };

        const settle = () => {
            if (owed && !props.view.pending.value) {
                void loadPage(page.value);
            }
        };

        onMounted(settle);

        // A folder that settles without changing the query (read denied, a
        // truncated tree) still owes the list its first load. After the
        // tick, so the query watch below goes first when the query moved.
        watch(() => props.view.pending.value, () => {
            void nextTick(settle);
        });

        // A page from outside (back / forward, an edited URL).
        watch(page, (next) => {
            if (!owed && next !== shown) {
                void loadPage(next);
            }
        });

        let lastSignature = signature();
        let lastPage = page.value;

        // The collection reads its `query` prop on every load but does not
        // watch it, so a changed filter, sort or folder asks for the reload.
        // POST flush: the prop is updated only once this component
        // re-rendered, and a pre-flush reload would send the previous query.
        // A folder still resolving holds the reload, so the list is not
        // emptied and refilled on every selection.
        watch(() => props.query, () => {
            const nextSignature = signature();
            const pageOnly = nextSignature === lastSignature && page.value !== lastPage;

            lastSignature = nextSignature;
            lastPage = page.value;

            if (props.view.pending.value) {
                return;
            }

            if (owed) {
                settle();

                return;
            }

            // the page watch loads a turned page
            if (pageOnly) {
                return;
            }

            // a changed filter, order or realm lists from the first page
            shown = 1;
            store.set({ [DATA_VIEW_PAGE_KEY]: '' });

            reload();
        }, { flush: 'post' });

        const turnPage = (data?: { pagination?: { offset?: number } }) => {
            const offset = data?.pagination?.offset ?? 0;

            store.set({ [DATA_VIEW_PAGE_KEY]: writeDataViewPage(Math.floor(offset / DATA_VIEW_PAGE_LIMIT) + 1) });
        };

        // A function, not a computed: `slots` is not reactive, so a computed
        // would never pick up a cell slot the parent adds later.
        const cellSlots = () => Object.keys(slots).filter((name) => name.startsWith('cell-'));

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PATH_SCOPE_TRUNCATED },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PATH_SCOPE_FAILED },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PATH_SCOPE_MISSING },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.RETRY },
        ]);

        return {
            cellSlots,
            collection,
            handleDeleted: (entity: ObjectLiteral) => emit('deleted', entity),
            handleFailed: (error: Error) => emit('failed', error),
            pathScope: props.view.pathScope,
            filterActive: props.view.filter.active,
            filterReset: props.view.filter.reset,
            pending: props.view.pending,
            sort: props.view.sort,
            loadOnSetup: () => !owed,
            turnPage,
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
            :body="{tag: 'div'}"
            :footer="true"
            :load-on-setup="loadOnSetup()"
            :realtime="realtime"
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
                    :load="turnPage"
                />
            </template>
            <template #body="props">
                <VCTable
                    v-model:sort="sort"
                    :data="props.data"
                    must-sort
                    :multi-sort="view.multiSort"
                    :columns="columns"
                    :busy="props.busy"
                >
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
                :active="filterActive"
                @reset="filterReset"
            >
                <slot name="filters" />
            </VCFilterPanel>
        </template>
    </VCFilterLayout>
</template>
