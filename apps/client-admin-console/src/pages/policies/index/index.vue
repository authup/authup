<script lang="ts">

import { defineQuery, eq } from '@rapiq/core';
import { computed, defineComponent, ref } from 'vue';
import { BuiltInPolicyType } from '@authup/access';
import { VCFormCheckbox } from '@vuecs/forms';
import type { FormOption } from '@vuecs/forms';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { VCTimeago } from '@vuecs/timeago';
import {
    AEntityDelete,
    APagination,
    APolicies,
    injectHTTPClient,
    injectStore,
    useEntityNameSearch,
    useEntityNameTranslator,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import type { Policy } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import type { EntityListQueryInput, ListLoadFn } from '@authup/client-web-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { storeToRefs } from 'pinia';
import type { TableColumn } from '@vuecs/table';
import FilterChoice from '../../../components/filter/FilterChoice.vue';
import FilterField from '../../../components/filter/FilterField.vue';
import FilterLayout from '../../../components/filter/FilterLayout.vue';
import FilterRail from '../../../components/filter/FilterRail.vue';
import FilterSearch from '../../../components/filter/FilterSearch.vue';
import FilterSelect from '../../../components/filter/FilterSelect.vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import {
    FILTER_NAME_SEARCH_FIELDS,
    buildFilterBooleanCondition,
    buildFilterSearchCondition,
    buildFilterValueCondition,
    composeFilters,
} from '../../../composables/filter-condition.ts';
import { useFilterQuery, watchFilterReload } from '../../../composables/filter-query.ts';
import { useTableSort, withSortableColumns } from '../../../composables/table-sort.ts';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

const FILTER_KEYS = [
    'q',
    'in',
    'type',
    'builtIn',
    'top',
] as const;

const POLICY_SORT_KEYS = ['name', 'createdAt', 'updatedAt'];

export default defineComponent({
    components: {
        EntityActivity,
        APagination,
        AEntityDelete,
        APolicies,
        FilterChoice,
        FilterField,
        FilterLayout,
        FilterRail,
        FilterSearch,
        FilterSelect,
        VCFormCheckbox,
        VCTimeago,
        VCButton,
        VCIcon,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const handleDeleted = (e: Policy) => {
            emit('deleted', e);
        };

        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);

        const filter = useFilterQuery(FILTER_KEYS);
        const sort = useTableSort({
            allowed: POLICY_SORT_KEYS,
            fallback: [],
            multiple: true,
        });
        const searchEntityNames = useEntityNameSearch();

        const query = computed(() => {
            const values = filter.values.value;

            return defineQuery<Policy>({
                filters: composeFilters({ realmId: [realmManagementId.value ?? null, null] }, [
                    buildFilterSearchCondition({
                        type: EntityType.POLICY,
                        text: values.q,
                        field: values.in,
                        fields: FILTER_NAME_SEARCH_FIELDS,
                        names: searchEntityNames,
                    }),
                    buildFilterValueCondition('type', values.type),
                    buildFilterBooleanCondition('builtIn', values.builtIn),
                    values.top === 'true' ? eq('parentId', null) : undefined,
                ]),
                sorts: sort.sorts.value,
            });
        });

        const collection = ref<{ load: ListLoadFn<EntityListQueryInput<Policy>>, busy: boolean } | null>(null);

        watchFilterReload(() => [filter.fingerprint.value, sort.fingerprint.value], () => collection.value);

        const topLevelOnly = computed<boolean>({
            get: () => filter.values.value.top === 'true',
            set: (value) => filter.set({ top: value ? 'true' : '' }),
        });

        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.policy.getStats(input);

        const hasEditPermission = usePermissionCheck({ name: PermissionName.PERMISSION_UPDATE });
        const hasDropPermission = usePermissionCheck({ name: PermissionName.PERMISSION_DELETE });

        const translateEntityName = useEntityNameTranslator();
        const displayName = (row: Policy) => translateEntityName(EntityType.POLICY, row);

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_CUSTOM },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_ORIGIN },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_TOP_LEVEL },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.BUILT_IN },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.DISPLAY_NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.TYPE },
        ]);

        const searchFields = computed<FormOption[]>(() => [
            { value: 'name', label: translations.name },
            { value: 'displayName', label: translations.displayName },
        ]);

        const typeOptions : FormOption[] = Object.values(BuiltInPolicyType)
            .map((value) => ({ value, label: value }));

        const originOptions = computed<FormOption[]>(() => [
            { value: 'true', label: translations.builtIn },
            { value: 'false', label: translations.filterCustom },
        ]);

        const columns: TableColumn<Policy>[] = withSortableColumns([
            {
                key: 'name',
                label: 'Name',
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'type',
                label: 'Type',
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'createdAt',
                label: 'Created at',
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'updatedAt',
                label: 'Updated at',
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'options',
                label: '',
                cellClass: 'text-center',
            },
        ], POLICY_SORT_KEYS);

        return {
            sortState: sort.state,
            collection,
            columns,
            displayName,
            filter,
            filterValues: filter.values,
            filterActive: filter.active,
            originOptions,
            searchFields,
            topLevelOnly,
            typeOptions,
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
        <APolicies
            ref="collection"
            :query="query"
            @deleted="handleDeleted"
        >
            <template #header>
                <EntityActivity
                    type="policy"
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
                    <template #cell-createdAt="{ row }">
                        <VCTimeago :datetime="row.createdAt" />
                    </template>
                    <template #cell-updatedAt="{ row }">
                        <VCTimeago :datetime="row.updatedAt" />
                    </template>
                    <template #cell-options="{ row }">
                        <VCButton
                            :as="VCLink"
                            :to="hasEditPermission ? `/policies/${row.id}` : undefined"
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
                            entity-type="policy"
                            :with-text="false"
                            :disabled="row.builtIn || !hasDropPermission"
                            @deleted="props.deleted"
                        />
                    </template>
                </VCTable>
            </template>
        </APolicies>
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
                <FilterField :label="translations.type">
                    <FilterSelect
                        :model-value="filterValues.type"
                        :options="typeOptions"
                        :label="translations.type"
                        @update:model-value="filter.set({ type: $event })"
                    />
                </FilterField>
                <FilterField :label="translations.filterOrigin">
                    <FilterChoice
                        :model-value="filterValues.builtIn"
                        :options="originOptions"
                        :label="translations.filterOrigin"
                        @update:model-value="filter.set({ builtIn: $event })"
                    />
                </FilterField>
                <VCFormCheckbox
                    v-model="topLevelOnly"
                    :label-content="translations.filterTopLevel"
                />
            </FilterRail>
        </template>
    </FilterLayout>
</template>
