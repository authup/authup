<script lang="ts">
import type { Path } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import {
    injectHTTPClient,
    injectStore,
    usePermissionCheck,
    useTranslation,
    useTranslations,
} from '@authup/client-web-kit';
import { useTranslate } from '@ilingo/vue';
import { APaths } from './APaths.ts';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { ICondition } from '@rapiq/core';
import {
    and,
    contains,
    defineQuery,
    or,
} from '@rapiq/core';
import { VCButton } from '@vuecs/button';
import type { FilterLayoutPlacement } from '@vuecs/filters';
import { VCFilterSearch } from '@vuecs/filters';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { useAlertDialog } from '@vuecs/overlays';
import { VCTimeago } from '@vuecs/timeago';
import type { TableColumn } from '@vuecs/table';
import { withSortableColumns } from '@vuecs/table';
import { storeToRefs } from 'pinia';
import type { PropType } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { useEntityDataView } from '../../../composables/data-view/index.ts';
import { compactConditions } from '../../../composables/filter-condition/index.ts';
import { readPathDeleteImpact } from '../../../composables/path-delete/index.ts';
import {
    PATH_SCOPE_QUERY_KEY,
    buildPathCollectionFilters,
    readPathScopeQuery,
} from '../../../composables/path-scope/index.ts';
import AEntityDataView from '../../data-view/AEntityDataView.vue';

const FILTER_KEYS = ['q', PATH_SCOPE_QUERY_KEY] as const;

const SORT_KEYS = ['path', 'createdAt'];

type DeleteCallbacks = {
    deleted: (item: Path) => void,
    reload: () => Promise<void>,
};

/** The APaths list with its filter rail, search, sorting and URL state. */
export default defineComponent({
    components: {
        AEntityDataView,
        VCButton,
        VCFilterSearch,
        VCIcon,
        VCTimeago,
    },
    props: {
        /** A condition the view always applies. */
        filter: {
            type: Object as PropType<ICondition>,
            default: undefined,
        },
        /** The details link of a row; without it the row has none. */
        recordTo: {
            type: Function as PropType<(row: Path) => string>,
            default: undefined,
        },
        /** Hide the delete action, whatever the actor may do. */
        readOnly: {
            type: Boolean,
            default: false,
        },
        placement: {
            type: String as PropType<FilterLayoutPlacement>,
            default: 'none',
        },
    },
    emits: ['deleted', 'failed'],
    setup(props, { emit }) {
        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);
        const httpClient = injectHTTPClient();

        const view = useEntityDataView({
            filters: FILTER_KEYS,
            sort: {
                allowed: SORT_KEYS,
                fallback: [{ key: 'path', direction: 'asc' }],
                multiple: true,
            },
        });

        // A record's breadcrumb links an ancestor segment to
        // `?path=<prefix>`, so the list narrows to that subtree when the
        // store names one. Without it the realm's folders and the global ones
        // are listed.
        // The path schema allows no filter on `name`, so the search matches
        // the full derived path and the display name.
        const query = computed(() => {
            const values = view.filter.values.value;

            const conditions = compactConditions([
                buildPathCollectionFilters(
                    readPathScopeQuery(values[PATH_SCOPE_QUERY_KEY]),
                    realmManagementId.value ?? null,
                ),
                props.filter,
                values.q ? or(contains('path', values.q), contains('displayName', values.q)) : undefined,
            ]);

            return defineQuery<Path>({
                filters: conditions.length === 1 ? conditions[0] : and(...conditions),
                // a path may exist globally and in the realm, so the order needs
                // a unique last key, or a row could repeat or miss on a page turn
                sorts: { ...view.sorts.value, id: 'ASC' },
            });
        });

        const canUpdate = usePermissionCheck({ name: PermissionName.PATH_UPDATE });
        const canDelete = usePermissionCheck({ name: PermissionName.PATH_DELETE });

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.PATH },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.DISPLAY_NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.GLOBAL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.DELETE },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.ABORT },
        ]);

        // Its own ref: `useTranslations` keys its output by the translation
        // key, and the entity noun and the field label are both `path`.
        const entityLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: EntityType.PATH,
            count: 1,
        });

        const confirmDialog = useAlertDialog();
        const translate = useTranslate();

        // Whole sentences, each of which holds on its own, so a number that
        // could not be read is left out without a gap.
        const describeDelete = async (row: Path) : Promise<string> => {
            const { paths, ...counts } = await readPathDeleteImpact(httpClient, row);

            const translateApp = (key: TranslatorTranslationAppKey, input: { count?: number, data?: Record<string, string> } = {}) => translate({
                namespace: TranslatorTranslationNamespace.APP,
                key,
                ...input,
            });

            const describeFolders = (subfolders: number | null) => {
                if (subfolders === null) {
                    return translateApp(TranslatorTranslationAppKey.PATH_DELETE_CONFIRM_UNKNOWN);
                }

                // no plural form selects zero in the catalogs' languages
                return subfolders === 0 ?
                    translateApp(TranslatorTranslationAppKey.PATH_DELETE_CONFIRM_SINGLE) :
                    translateApp(TranslatorTranslationAppKey.PATH_DELETE_CONFIRM_DESCRIPTION, { count: subfolders });
            };

            const items = await Promise.all([
                { key: EntityType.USER, count: counts.users },
                { key: EntityType.CLIENT, count: counts.clients },
                { key: EntityType.ROLE, count: counts.roles },
                { key: EntityType.PERMISSION, count: counts.permissions },
                { key: EntityType.POLICY, count: counts.policies },
            ].flatMap(({ key, count }) => (count === null ? [] : [
                translate({
                    namespace: TranslatorTranslationNamespace.ENTITY,
                    key,
                    count,
                }).then((noun) => `${count} ${noun}`),
            ])));

            const sentences = await Promise.all([
                describeFolders(paths),
                translateApp(TranslatorTranslationAppKey.PATH_DELETE_CONFIRM_UNFILED),
                ...(items.length > 0 ?
                    [translateApp(TranslatorTranslationAppKey.PATH_DELETE_CONFIRM_COUNTS, { data: { items: items.join(', ') } })] :
                    []),
                ...(row.realmId === null ?
                    [translateApp(TranslatorTranslationAppKey.PATH_DELETE_CONFIRM_GLOBAL)] :
                    []),
                translateApp(TranslatorTranslationAppKey.DELETE_CONFIRM_DESCRIPTION),
            ]);

            return sentences.join(' ');
        };

        // A folder delete is never refused on occupancy: it removes the subtree
        // and unfiles everything in it, so this dialog is the only place the
        // operator learns how much that is.
        const runDelete = async (row: Path, done: DeleteCallbacks) => {
            const description = await describeDelete(row);

            const confirmed = await confirmDialog({
                title: await translate({
                    namespace: TranslatorTranslationNamespace.APP,
                    key: TranslatorTranslationAppKey.DELETE_CONFIRM_TITLE,
                    data: { entity: entityLabel.value },
                }),
                description,
                confirmLabel: translations.delete,
                cancelLabel: translations.abort,
                tone: 'error',
            });

            if (!confirmed) {
                return;
            }

            try {
                const deleted = await httpClient.path.delete(row.id);

                done.deleted({ ...deleted.data, id: row.id });
            } catch (e) {
                emit('failed', e);

                return;
            }

            // the subfolders went with it, on this page and on others
            void done.reload();
        };

        // One dialog and one DELETE per click: a second click while the
        // first is still resolving would queue a second prompt and a second
        // request that answers 404.
        const deleteBusy = ref(false);
        const handleDelete = async (row: Path, done: DeleteCallbacks) => {
            if (deleteBusy.value) {
                return;
            }

            deleteBusy.value = true;

            try {
                await runDelete(row, done);
            } finally {
                deleteBusy.value = false;
            }
        };

        const columns = computed<TableColumn<Path>[]>(() => withSortableColumns([
            {
                key: 'path',
                label: translations.path,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'displayName',
                label: translations.displayName,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'global',
                label: translations.global,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'createdAt',
                label: translations.createdAt,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'options',
                label: '',
                cellClass: 'text-center',
            },
        ], SORT_KEYS));

        return {
            APaths,
            VCLink,
            canDelete,
            canUpdate,
            columns,
            handleDelete,
            handleDeleted: (entity: Path) => emit('deleted', entity),
            handleFailed: (e: Error) => emit('failed', e),
            query,
            set: view.filter.set,
            translations,
            values: view.filter.values,
            view,
        };
    },
});
</script>
<template>
    <AEntityDataView
        :view="view"
        :realtime="!filter"
        :component="APaths"
        :query="query"
        :columns="columns"
        :placement="placement"
        @deleted="handleDeleted"
        @failed="handleFailed"
    >
        <template #header>
            <slot name="header" />
            <VCFilterSearch
                :model-value="values.q"
                @update:model-value="set({ q: $event })"
            />
        </template>
        <template #cell-displayName="{ row }">
            {{ row.displayName ?? '' }}
        </template>
        <template #cell-global="{ row }">
            <VCIcon
                :name="!row.realmId ? 'fa6-solid:check' : 'fa6-solid:xmark'"
                :class="!row.realmId ? 'text-success-600' : 'text-error-600'"
            />
        </template>
        <template #cell-createdAt="{ row }">
            <VCTimeago :datetime="row.createdAt" />
        </template>
        <template #cell-options="{ row, deleted, reload }">
            <VCButton
                v-if="recordTo"
                :as="VCLink"
                :to="canUpdate ? recordTo(row) : undefined"
                :aria-label="translations.details"
                :title="translations.details"
                size="sm"
                color="primary"
                variant="outline"
                class="me-1"
                :disabled="!canUpdate"
            >
                <template #leading>
                    <VCIcon name="fa6-solid:bars" />
                </template>
            </VCButton>
            <VCButton
                v-if="!readOnly"
                :aria-label="translations.delete"
                :title="translations.delete"
                size="sm"
                color="error"
                variant="outline"
                :disabled="!canDelete"
                @click.prevent="handleDelete(row, { deleted, reload })"
            >
                <template #leading>
                    <VCIcon name="fa6-solid:trash" />
                </template>
            </VCButton>
        </template>
    </AEntityDataView>
</template>
