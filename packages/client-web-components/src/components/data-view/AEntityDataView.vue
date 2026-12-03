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

        // The page the list shows, so a store write the list caused itself
        // (a footer click, a reset) loads nothing twice.
        let shown = 1;
        // A page named in the URL is the first load's own: the list does
        // not load page 1 on setup and then jump.
        let awaiting = page.value > 1;

        const loadPage = (next: number) => {
            shown = next;
            awaiting = false;

            return collection.value?.load({
                pagination: {
                    limit: DATA_VIEW_PAGE_LIMIT,
                    offset: (next - 1) * DATA_VIEW_PAGE_LIMIT,
                },
            });
        };

        onMounted(() => {
            if (awaiting && !props.view.pending.value) {
                void loadPage(page.value);
            }
        });

        // A page from outside (back / forward, an edited URL).
        watch(page, (next) => {
            if (next !== shown && !awaiting) {
                void loadPage(next);
            }
        });

        // The collection reads its `query` prop on every load but does not
        // watch it, so a changed filter, sort or folder asks for the reload.
        // POST flush: the prop is updated only once this component
        // re-rendered, and a pre-flush reload would send the previous query.
        // A folder still resolving holds the reload, so the list is not
        // emptied and refilled on every selection. A view recomputes its
        // query on any store write, a page write included, so the reload
        // compares what it would send.
        let sent = JSON.stringify(props.query);

        watch(() => props.query, (query) => {
            const next = JSON.stringify(query);

            if (next === sent) {
                return;
            }

            sent = next;

            if (props.view.pending.value) {
                return;
            }

            if (awaiting) {
                void loadPage(page.value);

                return;
            }

            // a changed filter or order lists from the first page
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
            loadOnSetup: () => !props.view.pending.value && !awaiting,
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
