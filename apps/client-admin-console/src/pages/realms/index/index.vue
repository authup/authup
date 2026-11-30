<script lang="ts">
import { and, defineQuery } from '@rapiq/core';
import type { FormOption } from '@vuecs/forms';
import { VCTimeago } from '@vuecs/timeago';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import type { Realm } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import {
    AEntityDelete,
    APagination,
    ARealms,
    injectHTTPClient,
    injectStore,
    useEntityNameSearch,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import type { EntityListQueryInput, ListLoadFn } from '@authup/client-web-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { storeToRefs } from 'pinia';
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
    compactConditions,
} from '../../../composables/filter-condition.ts';
import { useFilterQuery, watchFilterReload } from '../../../composables/filter-query.ts';
import { useTableSort, withSortableColumns } from '../../../composables/table-sort.ts';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

const FILTER_KEYS = ['q', 'in', 'builtIn'] as const;

const REALM_SORT_KEYS = ['name', 'updatedAt', 'createdAt'];

export default defineComponent({
    components: {
        EntityActivity,
        APagination,
        AEntityDelete,
        ARealms,
        FilterChoice,
        FilterField,
        FilterLayout,
        FilterRail,
        FilterSearch,
        VCTimeago,
        VCButton,
        VCIcon,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);

        const handleDeleted = (e: Realm) => {
            emit('deleted', e);
        };

        const filter = useFilterQuery(FILTER_KEYS);
        const sort = useTableSort({
            allowed: REALM_SORT_KEYS,
            fallback: [],
            multiple: true,
        });
        const searchEntityNames = useEntityNameSearch();

        const query = computed(() => {
            const values = filter.values.value;

            const conditions = compactConditions([
                buildFilterSearchCondition({
                    type: EntityType.REALM,
                    text: values.q,
                    field: values.in,
                    fields: FILTER_NAME_SEARCH_FIELDS,
                    names: searchEntityNames,
                }),
                buildFilterBooleanCondition('builtIn', values.builtIn),
            ]);

            return defineQuery<Realm>({
                sorts: sort.sorts.value,
                ...(conditions.length > 0 ? { filters: and(...conditions) } : {}),
            });
        });

        const collection = ref<{ load: ListLoadFn<EntityListQueryInput<Realm>>, busy: boolean } | null>(null);

        watchFilterReload(() => [filter.fingerprint.value, sort.fingerprint.value], () => collection.value);

        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.realm.getStats(input);

        const hasEditPermission = usePermissionCheck({ name: PermissionName.REALM_UPDATE });
        const hasDropPermission = usePermissionCheck({ name: PermissionName.REALM_DELETE });

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.DETAILS,
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.SET_MANAGEMENT_REALM,
            },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_ORIGIN },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_CUSTOM },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.BUILT_IN },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.DISPLAY_NAME },
        ]);

        const searchFields = computed<FormOption[]>(() => [
            { value: 'name', label: translations.name },
            { value: 'displayName', label: translations.displayName },
        ]);

        const originOptions = computed<FormOption[]>(() => [
            { value: 'true', label: translations.builtIn },
            { value: 'false', label: translations.filterCustom },
        ]);

        const columns: TableColumn<Realm>[] = withSortableColumns([
            {
                key: 'name',
                label: 'Name',
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'updatedAt',
                label: 'Updated At',
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'createdAt',
                label: 'Created At',
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'options',
                label: '',
                cellClass: 'text-center',
            },
        ], REALM_SORT_KEYS);

        return {
            collection,
            filter,
            filterActive: filter.active,
            filterValues: filter.values,
            originOptions,
            searchFields,
            query,
            columns,
            sortState: sort.state,
            loadStats,
            hasEditPermission,
            hasDropPermission,
            handleDeleted,
            realmManagementId,
            setRealmManagement: store.setRealmManagement,
            translations,
            VCLink,
        };
    },
});
</script>
<template>
    <FilterLayout>
        <ARealms
            ref="collection"
            :query="query"
            @deleted="handleDeleted"
        >
            <template #header>
                <EntityActivity
                    type="realm"
                    :load="loadStats"
                    :realm-scoped="false"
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
                    <template #cell-updatedAt="{ row }">
                        <VCTimeago :datetime="row.updatedAt" />
                    </template>
                    <template #cell-options="{ row }">
                        <VCButton
                            v-if="realmManagementId !== row.id"
                            :aria-label="translations.setManagementRealm"
                            :title="translations.setManagementRealm"
                            size="sm"
                            color="primary"
                            class="me-1 border border-transparent"
                            @click.prevent="setRealmManagement(row)"
                        >
                            <template #leading>
                                <VCIcon name="fa6-solid:check" />
                            </template>
                        </VCButton>
                        <VCButton
                            :as="VCLink"
                            :to="hasEditPermission ? `/realms/${row.id}` : undefined"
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
                            entity-type="realm"
                            :with-text="false"
                            :disabled="row.builtIn || !hasDropPermission"
                            @deleted="props.deleted"
                        />
                    </template>
                </VCTable>
            </template>
        </ARealms>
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
