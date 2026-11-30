<script lang="ts">
import { defineQuery } from '@rapiq/core';
import type { Scope } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    AEntityDelete,
    APagination,
    AScopes,
    injectHTTPClient,
    injectStore,
    useEntityNameSearch,
    useEntityNameTranslator,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import type { EntityListQueryInput, ListLoadFn } from '@authup/client-web-kit';
import { storeToRefs } from 'pinia';
import { VCButton } from '@vuecs/button';
import type { FormOption } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import type { TableColumn } from '@vuecs/table';
import { computed, defineComponent, ref } from 'vue';
import FilterChoice from '../../../components/filter/FilterChoice.vue';
import FilterField from '../../../components/filter/FilterField.vue';
import FilterLayout from '../../../components/filter/FilterLayout.vue';
import FilterRail from '../../../components/filter/FilterRail.vue';
import FilterSearch from '../../../components/filter/FilterSearch.vue';
import {
    FILTER_NAME_SEARCH_FIELDS,
    buildFilterBooleanCondition,
    buildFilterSearchCondition,
    composeFilters,
} from '../../../composables/filter-condition.ts';
import { useFilterQuery, watchFilterReload } from '../../../composables/filter-query.ts';
import { useTableSort, withSortableColumns } from '../../../composables/table-sort.ts';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

const FILTER_KEYS = ['q', 'in', 'builtIn'] as const;

const SCOPE_SORT_KEYS = ['name', 'createdAt', 'updatedAt'];

export default defineComponent({
    components: {
        EntityActivity,
        APagination,
        AScopes,
        FilterChoice,
        FilterField,
        FilterLayout,
        FilterRail,
        FilterSearch,
        AEntityDelete,
        VCButton,
        VCIcon,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const handleDeleted = (e: Scope) => {
            emit('deleted', e);
        };

        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);

        const filter = useFilterQuery(FILTER_KEYS);
        const sort = useTableSort({
            allowed: SCOPE_SORT_KEYS,
            fallback: [],
            multiple: true,
        });
        const searchEntityNames = useEntityNameSearch();

        const query = computed(() => {
            const values = filter.values.value;

            return defineQuery<Scope>({
                filters: composeFilters({ realmId: [realmManagementId.value ?? null, null] }, [
                    buildFilterSearchCondition({
                        type: EntityType.SCOPE,
                        text: values.q,
                        field: values.in,
                        fields: FILTER_NAME_SEARCH_FIELDS,
                        names: searchEntityNames,
                    }),
                    buildFilterBooleanCondition('builtIn', values.builtIn),
                ]),
                sorts: sort.sorts.value,
            });
        });

        const collection = ref<{ load: ListLoadFn<EntityListQueryInput<Scope>>, busy: boolean } | null>(null);

        watchFilterReload(() => [filter.fingerprint.value, sort.fingerprint.value], () => collection.value);

        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.scope.getStats(input);

        const hasEditPermission = usePermissionCheck({ name: PermissionName.SCOPE_UPDATE });
        const hasDropPermission = usePermissionCheck({ name: PermissionName.SCOPE_DELETE });

        const translateEntityName = useEntityNameTranslator();
        const displayName = (row: Scope) => translateEntityName(EntityType.SCOPE, row);

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.NAME,
            },
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.BUILT_IN,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.DISPLAY_NAME,
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.FILTER_ORIGIN,
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.FILTER_CUSTOM,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.CREATED_AT,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.UPDATED_AT,
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.DETAILS,
            },
        ]);

        const searchFields = computed<FormOption[]>(() => [
            { value: 'name', label: translations.name },
            { value: 'displayName', label: translations.displayName },
        ]);

        const originOptions = computed<FormOption[]>(() => [
            { value: 'true', label: translations.builtIn },
            { value: 'false', label: translations.filterCustom },
        ]);

        const columns = computed<TableColumn<Scope>[]>(() => withSortableColumns([
            {
                key: 'name',
                label: translations.name,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'builtIn',
                label: translations.builtIn,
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
                key: 'updatedAt',
                label: translations.updatedAt,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'options',
                label: '',
                cellClass: 'text-center',
            },
        ], SCOPE_SORT_KEYS));

        return {
            sortState: sort.state,
            collection,
            filter,
            filterActive: filter.active,
            filterValues: filter.values,
            originOptions,
            searchFields,
            columns,
            displayName,
            hasEditPermission,
            hasDropPermission,
            handleDeleted,
            loadStats,
            query,
            translations,
            VCLink,
        };
    },
});
</script>
<template>
    <FilterLayout>
        <AScopes
            ref="collection"
            :query="query"
            @deleted="handleDeleted"
        >
            <template #header>
                <EntityActivity
                    type="scope"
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
                    must-sort
                    multi-sort
                    :columns="columns"
                    :busy="props.busy"
                >
                    <template #cell-name="{ row }">
                        {{ displayName(row) }}
                        <small
                            v-if="displayName(row) !== row.name"
                            class="block text-fg-muted"
                        >{{ row.name }}</small>
                    </template>
                    <template #cell-builtIn="{ row }">
                        <VCIcon
                            :name="row.builtIn ? 'fa6-solid:check' : 'fa6-solid:xmark'"
                            :class="row.builtIn ? 'text-success-600' : 'text-error-600'"
                        />
                    </template>
                    <template #cell-createdAt="{ row }">
                        <VCTimeago :datetime="row.createdAt" />
                    </template>
                    <template #cell-updatedAt="{ row }">
                        <VCTimeago :datetime="row.updatedAt" />
                    </template>
                    <template #cell-options="{ row }">
                        <VCButton
                            :as="VCLink"
                            :to="hasEditPermission ? `/scopes/${row.id}` : undefined"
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
                            entity-type="scope"
                            :with-text="false"
                            :disabled="row.builtIn || !hasDropPermission"
                            @deleted="props.deleted"
                        />
                    </template>
                </VCTable>
            </template>
        </AScopes>
        <template #filters>
            <FilterRail
                :active="filterActive"
                @reset="filter.reset"
            >
                <FilterSearch
                    :model-value="filterValues.q"
                    :field="filterValues.in"
                    :fields="searchFields"
                    @update:model-value="filter.set({ q: $event })"
                    @update:field="filter.set({ in: $event })"
                />
                <FilterField :label="translations.filterOrigin">
                    <FilterChoice
                        :model-value="filterValues.builtIn"
                        :options="originOptions"
                        :label="translations.filterOrigin"
                        @update:model-value="filter.set({ builtIn: $event })"
                    />
                </FilterField>
            </FilterRail>
        </template>
    </FilterLayout>
</template>
