<script lang="ts">
import { defineQuery, eq } from '@rapiq/core';
import type { ICondition } from '@rapiq/core';
import type { FormOption } from '@vuecs/forms';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { VCTimeago } from '@vuecs/timeago';
import {
    AEntityDelete,
    APagination,
    APermissions,
    injectHTTPClient,
    injectStore,
    useEntityNameSearch,
    useEntityNameTranslator,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import type { EntityListQueryInput, ListLoadFn } from '@authup/client-web-kit';
import type { Permission } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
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
import FilterSelect from '../../../components/filter/FilterSelect.vue';
import {
    FILTER_NAME_SEARCH_FIELDS,
    buildFilterBooleanCondition,
    buildFilterSearchCondition,
    composeFilters,
} from '../../../composables/filter-condition.ts';
import { useClientFilterOptions } from '../../../composables/filter-options.ts';
import { useFilterQuery, watchFilterReload } from '../../../composables/filter-query.ts';
import { useTableSort, withSortableColumns } from '../../../composables/table-sort.ts';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

const FILTER_KEYS = ['q', 'in', 'builtIn', 'owner', 'realm'] as const;

/** The owner filter's value for a definition no client owns. */
const OWNER_NONE = 'none';

/** The realm filter's values: global definitions, or the managed realm's own. */
const REALM_GLOBAL = 'global';
const REALM_CURRENT = 'current';

function buildOwnerCondition(value: string) : ICondition | undefined {
    if (!value) {
        return undefined;
    }

    return eq('clientId', value === OWNER_NONE ? null : value);
}

function buildRealmCondition(value: string, realmId: string | null) : ICondition | undefined {
    if (value === REALM_GLOBAL) {
        return eq('realmId', null);
    }

    if (value === REALM_CURRENT) {
        return eq('realmId', realmId);
    }

    return undefined;
}

const PERMISSION_SORT_KEYS = ['name', 'createdAt', 'updatedAt'];

export default defineComponent({
    components: {
        EntityActivity,
        APagination,
        AEntityDelete,
        APermissions,
        FilterChoice,
        FilterField,
        FilterLayout,
        FilterRail,
        FilterSearch,
        FilterSelect,
        VCTimeago,
        VCButton,
        VCIcon,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const handleDeleted = (e: Permission) => {
            emit('deleted', e);
        };

        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);

        const filter = useFilterQuery(FILTER_KEYS);
        const sort = useTableSort({
            allowed: PERMISSION_SORT_KEYS,
            fallback: [],
            multiple: true,
        });
        const searchEntityNames = useEntityNameSearch();

        const query = computed(() => {
            const values = filter.values.value;
            const realmId = realmManagementId.value ?? null;

            return defineQuery<Permission>({
                filters: composeFilters({ realmId: [realmId, null] }, [
                    buildFilterSearchCondition({
                        type: EntityType.PERMISSION,
                        text: values.q,
                        field: values.in,
                        fields: FILTER_NAME_SEARCH_FIELDS,
                        names: searchEntityNames,
                    }),
                    buildFilterBooleanCondition('builtIn', values.builtIn),
                    buildOwnerCondition(values.owner),
                    buildRealmCondition(values.realm, realmId),
                ]),
                sorts: sort.sorts.value,
            });
        });

        const collection = ref<{ load: ListLoadFn<EntityListQueryInput<Permission>>, busy: boolean } | null>(null);

        watchFilterReload(() => [filter.fingerprint.value, sort.fingerprint.value], () => collection.value);

        const hasClientReadPermission = usePermissionCheck({ name: PermissionName.CLIENT_READ });
        const clientOptions = useClientFilterOptions({
            realmId: realmManagementId,
            enabled: hasClientReadPermission,
        });

        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.permission.getStats(input);

        const hasEditPermission = usePermissionCheck({ name: PermissionName.PERMISSION_UPDATE });
        const hasDropPermission = usePermissionCheck({ name: PermissionName.PERMISSION_DELETE });

        const translateEntityName = useEntityNameTranslator();
        const displayName = (row: Permission) => translateEntityName(EntityType.PERMISSION, row);

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_ORIGIN },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_CUSTOM },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_OWNER },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_OWNER_NONE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_REALM_CURRENT },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.BUILT_IN },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.GLOBAL },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.DISPLAY_NAME },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.REALM,
                count: 1,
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

        const ownerOptions = computed<FormOption[]>(() => [
            { value: OWNER_NONE, label: translations.filterOwnerNone },
            ...clientOptions.value,
        ]);

        const realmOptions = computed<FormOption[]>(() => [
            { value: REALM_GLOBAL, label: translations.global },
            { value: REALM_CURRENT, label: translations.filterRealmCurrent },
        ]);

        const columns: TableColumn<Permission>[] = withSortableColumns([
            {
                key: 'name',
                label: 'Name',
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'builtIn',
                label: 'Built in?',
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'global',
                label: 'Global?',
                headerClass: 'text-center',
                cellClass: 'text-center',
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
        ], PERMISSION_SORT_KEYS);

        return {
            sortState: sort.state,
            collection,
            columns,
            filter,
            filterActive: filter.active,
            filterValues: filter.values,
            originOptions,
            ownerOptions,
            realmOptions,
            searchFields,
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
        <APermissions
            ref="collection"
            :query="query"
            @deleted="handleDeleted"
        >
            <template #header>
                <EntityActivity
                    type="permission"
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
                    <template #cell-global="{ row }">
                        <VCIcon
                            :name="!row.realmId ? 'fa6-solid:check' : 'fa6-solid:xmark'"
                            :class="!row.realmId ? 'text-success-600' : 'text-error-600'"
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
                            :to="hasEditPermission ? `/permissions/${row.id}` : undefined"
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
                            entity-type="permission"
                            :with-text="false"
                            :disabled="row.builtIn || !hasDropPermission"
                            @deleted="props.deleted"
                        />
                    </template>
                </VCTable>
            </template>
        </APermissions>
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
                <FilterField :label="translations.realm">
                    <FilterChoice
                        :model-value="filterValues.realm"
                        :options="realmOptions"
                        :label="translations.realm"
                        @update:model-value="filter.set({ realm: $event })"
                    />
                </FilterField>
                <FilterField :label="translations.filterOwner">
                    <FilterSelect
                        :model-value="filterValues.owner"
                        :options="ownerOptions"
                        :label="translations.filterOwner"
                        @update:model-value="filter.set({ owner: $event })"
                    />
                </FilterField>
            </FilterRail>
        </template>
    </FilterLayout>
</template>
