<script setup lang="ts" generic="Row extends ObjectLiteral">
/**
 * An entity collection with a filter panel and pagination, over the state of
 * {@link useEntityCollectionView}. The view's own component (`AUsers`, ...) loads the
 * rows, and the `body` slot draws the page ({@link AEntityTable}, or any
 * other presentation) with the row actions.
 *
 * A generic `<script setup>`: only a generic component types its rows for
 * any entity. It can not sit in an Options-API `components: {}`, so its
 * callers are `<script setup>` too.
 */
import type { ObjectLiteral } from '@authup/kit';
import { useTranslations } from '@authup/client-web-kit';
import { TranslatorTranslationActionKey, TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { VCButton } from '@vuecs/button';
import { VCAlert } from '@vuecs/elements';
import type { FilterLayoutPlacement } from '@vuecs/filters';
import { VCFilterLayout, VCFilterPanel } from '@vuecs/filters';
import type { VNode } from 'vue';
import {
    nextTick,
    onMounted,
    ref,
    watch,
} from 'vue';
import type { EntityCollectionView } from '../../composables/entity-collection-view/index.ts';
import { ENTITY_COLLECTION_VIEW_PRESENTATION_KEY } from '../../composables/entity-collection-view/index.ts';
import type { ReloadableCollection } from '../../composables/path-scope/index.ts';
import { createCollectionReloader } from '../../composables/path-scope/index.ts';
import { APagination } from '../utility/pagination/APagination.ts';
import AEntityCollectionPresentationSwitch from './AEntityCollectionPresentationSwitch.vue';
import { provideEntityCollectionViewContext } from './context.ts';
import type { EntityCollectionComponent, EntityCollectionPage } from './types.ts';

const props = withDefaults(defineProps<{
    view: EntityCollectionView<string, Record<string, unknown>>,
    /** The kit collection component that loads the rows. */
    component: EntityCollectionComponent<Row>,
    query: ObjectLiteral,
    placement?: FilterLayoutPlacement,
    /**
     * Live socket inserts and updates. A view with a locked filter turns
     * them off, since a socket event is not checked against its query.
     */
    realtime?: boolean,
}>(), {
    placement: 'right',
    realtime: true,
});

const emit = defineEmits<{
    deleted: [entity: Row],
    failed: [error: Error],
}>();

defineSlots<{
    header?: (props: Record<string, unknown>) => VNode[],
    filters?: () => VNode[],
    /** Draws the page. */
    body: (props: EntityCollectionPage<Row>) => VNode[],
}>();

const collection = ref<ReloadableCollection | null>(null);
const { pagination } = props.view;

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
// outside the store (the realm switcher, a reactive base filter). The
// presentation is no narrowing, and changes no query that would see it.
let storeChanges = 0;
let storeChangesSeen = 0;

watch(() => JSON.stringify(Object.entries(props.view.store.values.value)
    .filter(([key]) => key !== ENTITY_COLLECTION_VIEW_PRESENTATION_KEY)), () => {
    storeChanges += 1;
}, { flush: 'sync' });

// The collection reads its `query` prop on every load but does not
// watch it, so a changed filter, sort, folder or page asks for the
// load. A filter, sort or folder write clears the page in the same
// write (`usePaginationState`), so both arrive in one flush. POST
// flush: the prop is updated only once this component re-rendered,
// and a pre-flush load would send the previous query. A folder still
// resolving holds the load, so the list is not emptied and refilled
// on every selection.
// The presentation the watch below saw last. A switch rebuilds the query
// (its store write is read with the filters), with new bounds for a
// time-dependent filter, but narrows nothing.
let presentationSeen = props.view.presentation.value;

watch([() => props.query, pagination.page], ([query, page], [queryBefore, pageBefore]) => {
    const switched = props.view.presentation.value !== presentationSeen;

    presentationSeen = props.view.presentation.value;

    // A presentation switch, or a store write of a key the query does not
    // read, keeps the page and loads nothing. The write is seen all the
    // same, so a later narrowing from outside is not taken for it.
    if (page === pageBefore && (switched || JSON.stringify(query) === JSON.stringify(queryBefore))) {
        storeChangesSeen = storeChanges;

        return;
    }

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

// After the watch above in the same flush: a switch that rebuilt no query
// is seen here.
watch(() => props.view.presentation.value, (value) => {
    presentationSeen = value;
}, { flush: 'post' });

const translations = useTranslations([
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PATH_SCOPE_TRUNCATED },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PATH_SCOPE_FAILED },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PATH_SCOPE_MISSING },
    { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.RETRY },
]);

// A switch placed inside the view (`AEntityCollectionPresentationSwitch` in
// the header) replaces the view's own.
const switches = ref(0);

provideEntityCollectionViewContext({ view: props.view, switches });

const handleDeleted = (entity: Row) => emit('deleted', entity);
const handleFailed = (error: Error) => emit('failed', error);
const { pathScope } = props.view;
// Selecting a search field alone activates the panel without narrowing the query.
const hasActiveFilters = props.view.filter.active;
const hasAppliedFilters = props.view.hasAppliedFilters ?? props.view.filter.active;
const filterReset = props.view.filter.reset;
const loadOnSetup = () => !owed;
const reload = load;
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
                <div
                    v-if="switches === 0 && view.presentations.length > 1"
                    class="a-entity-collection-view-presentations"
                >
                    <AEntityCollectionPresentationSwitch fallback />
                </div>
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
                <slot
                    name="body"
                    :data="props.data"
                    :busy="props.busy"
                    :deleted="props.deleted"
                    :updated="props.updated"
                    :reload="reload"
                />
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
