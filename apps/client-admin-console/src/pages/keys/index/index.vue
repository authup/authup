<script lang="ts">
import { defineQuery } from '@rapiq/core';
import type { Key } from '@authup/core-kit';
import { EntityType, KeyStatus, PermissionName } from '@authup/core-kit';
import { JWKType, JWKUse } from '@authup/specs';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    AEntityDelete,
    AKeys,
    APagination,
    extractErrorContext,
    injectHTTPClient,
    injectStore,
    useEntityNameSearch,
    usePermissionCheck,
    useTranslations,
    useTranslator,
} from '@authup/client-web-kit';
import type { EntityListQueryInput, ListLoadFn } from '@authup/client-web-kit';
import { storeToRefs } from 'pinia';
import { VCButton } from '@vuecs/button';
import type { FormOption } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { useAlertDialog } from '@vuecs/overlays';
import type { TableColumn } from '@vuecs/table';
import { VCTimeago } from '@vuecs/timeago';
import { computed, defineComponent, ref } from 'vue';
import FilterChoice from '../../../components/filter/FilterChoice.vue';
import FilterField from '../../../components/filter/FilterField.vue';
import FilterLayout from '../../../components/filter/FilterLayout.vue';
import FilterRail from '../../../components/filter/FilterRail.vue';
import FilterSearch from '../../../components/filter/FilterSearch.vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';
import {
    buildFilterSearchCondition,
    buildFilterValueCondition,
    composeFilters,
} from '../../../composables/filter-condition.ts';
import { useFilterQuery, watchFilterReload } from '../../../composables/filter-query.ts';
import { useTableSort, withSortableColumns } from '../../../composables/table-sort.ts';

const FILTER_KEYS = [
    'q',
    'status',
    'use',
    'type',
] as const;

const KEY_SORT_KEYS = [
    'name',
    'use',
    'status',
    'priority',
    'createdAt',
];

// VCTable deliberately stays globally registered — its generic component
// signature is not assignable to the Options-API `components: {}` slot
// (see structure.md → Table usage).
export default defineComponent({
    components: {
        EntityActivity,
        APagination,
        AKeys,
        FilterChoice,
        FilterField,
        FilterLayout,
        FilterRail,
        FilterSearch,
        AEntityDelete,
        VCButton,
        VCIcon,
        VCTimeago,
    },
    emits: ['deleted', 'failed'],
    setup(_props, { emit }) {
        const handleDeleted = (e: Key) => {
            emit('deleted', e);
        };

        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);

        const filter = useFilterQuery(FILTER_KEYS);
        const sort = useTableSort({
            allowed: KEY_SORT_KEYS,
            fallback: [],
            multiple: true,
        });
        const searchEntityNames = useEntityNameSearch();

        const query = computed(() => {
            const values = filter.values.value;

            return defineQuery<Key>({
                sorts: sort.sorts.value,
                filters: composeFilters({ realmId: [realmManagementId.value ?? null, null] }, [
                    buildFilterSearchCondition({
                        type: EntityType.KEY,
                        text: values.q,
                        field: '',
                        fields: [],
                        names: searchEntityNames,
                    }),
                    buildFilterValueCondition('status', values.status),
                    buildFilterValueCondition('use', values.use),
                    buildFilterValueCondition('type', values.type),
                ]),
            });
        });

        const collection = ref<{ load: ListLoadFn<EntityListQueryInput<Key>>, busy: boolean } | null>(null);

        watchFilterReload(() => [filter.fingerprint.value, sort.fingerprint.value], () => collection.value);

        const statusOptions : FormOption[] = Object.values(KeyStatus)
            .map((value) => ({ value, label: value }));

        const useOptions : FormOption[] = Object.values(JWKUse)
            .map((value) => ({ value, label: value }));

        const typeOptions : FormOption[] = Object.values(JWKType)
            .map((value) => ({ value, label: value }));

        const hasEditPermission = usePermissionCheck({ name: PermissionName.KEY_UPDATE });
        const hasDropPermission = usePermissionCheck({ name: PermissionName.KEY_DELETE });

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.NAME,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.USE,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.STATUS,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.PRIORITY,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.TYPE,
            },

            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.CREATED_AT,
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.DETAILS,
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.KEY_DELETE_FORCE_CONFIRM_TITLE,
            },
            {
                namespace: TranslatorTranslationNamespace.ACTION,
                key: TranslatorTranslationActionKey.DELETE,
            },
            {
                namespace: TranslatorTranslationNamespace.ACTION,
                key: TranslatorTranslationActionKey.ABORT,
            },
        ]);

        const columns = computed<TableColumn<Key>[]>(() => withSortableColumns([
            {
                key: 'name',
                label: translations.name,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'use',
                label: translations.use,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'status',
                label: translations.status,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'priority',
                label: translations.priority,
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
        ], KEY_SORT_KEYS));

        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.key.getStats(input);
        const confirmDialog = useAlertDialog();
        const translate = useTranslator();

        // deleting a referenced enc key answers 409 + the dependent-blob
        // count — surface a crypto-shred confirmation and retry with force.
        const handleDeleteFailed = async (
            row: Key,
            deletedCb: (item: Key) => void,
            e: Error,
        ) => {
            const ctx = extractErrorContext(e);

            if (ctx.status !== 409 || typeof ctx.data?.references !== 'number') {
                emit('failed', e);

                return;
            }

            const confirmed = await confirmDialog({
                title: translations.keyDeleteForceConfirmTitle,
                description: await translate({
                    namespace: TranslatorTranslationNamespace.APP,
                    key: TranslatorTranslationAppKey.KEY_DELETE_FORCE_CONFIRM_DESCRIPTION,
                    data: { count: ctx.data.references },
                }),
                confirmLabel: translations.delete,
                cancelLabel: translations.abort,
                tone: 'error',
            });

            if (!confirmed) {
                return;
            }

            try {
                const deleted = await httpClient.key.delete(row.id, { force: true });

                deletedCb({ ...deleted.data, id: row.id });
            } catch (err) {
                emit('failed', err);
            }
        };

        return {
            collection,
            columns,
            filter,
            filterValues: filter.values,
            filterActive: filter.active,
            hasEditPermission,
            hasDropPermission,
            handleDeleted,
            handleDeleteFailed,
            statusOptions,
            typeOptions,
            useOptions,
            loadStats,
            query,
            sortState: sort.state,
            translations,
            VCLink,
        };
    },
});
</script>
<template>
    <FilterLayout>
        <AKeys
            ref="collection"
            :query="query"
            @deleted="handleDeleted"
        >
            <template #header>
                <EntityActivity
                    type="key"
                    :load="loadStats"
                />
            </template>
            <template #footer="props">
                <APagination
                    :busy="props.busy"
                    :meta="props.meta"
                    :load="props.load"
                />
            </template>
            <template #body="props">
                <VCTable
                    v-model:sort="sortState"
                    :data="props.data"
                    :columns="columns"
                    :busy="props.busy"
                    must-sort
                    multi-sort
                >
                    <template #cell-createdAt="{ row }">
                        <VCTimeago :datetime="row.createdAt" />
                    </template>
                    <template #cell-options="{ row }">
                        <VCButton
                            :as="VCLink"
                            :to="hasEditPermission ? `/keys/${row.id}` : undefined"
                            :aria-label="translations.details"
                            :title="translations.details"
                            size="sm"
                            color="primary"
                            variant="outline"
                            class="me-1"
                            :disabled="!hasEditPermission"
                        >
                            <template #leading>
                                <VCIcon name="fa6-solid:bars" />
                            </template>
                        </VCButton>
                        <AEntityDelete
                            :entity-id="row.id"
                            entity-type="key"
                            :with-text="false"
                            :disabled="!hasDropPermission"
                            @deleted="props.deleted"
                            @failed="(e: Error) => handleDeleteFailed(row, props.deleted, e)"
                        />
                    </template>
                </VCTable>
            </template>
        </AKeys>
        <template #filters>
            <FilterRail
                :active="filterActive"
                @reset="filter.reset"
            >
                <FilterSearch
                    :model-value="filterValues.q"
                    @update:model-value="filter.set({ q: $event })"
                />
                <FilterField :label="translations.status">
                    <FilterChoice
                        :model-value="filterValues.status"
                        :options="statusOptions"
                        :label="translations.status"
                        @update:model-value="filter.set({ status: $event })"
                    />
                </FilterField>
                <FilterField :label="translations.use">
                    <FilterChoice
                        :model-value="filterValues.use"
                        :options="useOptions"
                        :label="translations.use"
                        @update:model-value="filter.set({ use: $event })"
                    />
                </FilterField>
                <FilterField :label="translations.type">
                    <FilterChoice
                        :model-value="filterValues.type"
                        :options="typeOptions"
                        :label="translations.type"
                        @update:model-value="filter.set({ type: $event })"
                    />
                </FilterField>
            </FilterRail>
        </template>
    </FilterLayout>
</template>
