<script lang="ts">

import { defineQuery } from '@rapiq/core';
import { storeToRefs } from 'pinia';
import type { Client } from '@authup/core-kit';
import { ClientAuthMethod, EntityType, PermissionName } from '@authup/core-kit';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationClientKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
    TranslatorTranslationVuecsKey,
} from '@authup/i18n';
import type { EntityListQueryInput, ListLoadFn } from '@authup/client-web-kit';
import {
    AClients,
    AEntityDelete,
    APagination,
    APathTree,
    injectHTTPClient,
    injectStore,
    useEntityNameSearch,
    usePermissionCheck,
    usePermissionCheckState,
    useTranslations,
} from '@authup/client-web-kit';
import { VCButton } from '@vuecs/button';
import { VCAlert } from '@vuecs/elements';
import { VCFormDateRange, createDateRangePresets } from '@vuecs/forms';
import type { DateRangeValue, FormOption } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import type { TableColumn } from '@vuecs/table';
import {
    computed,
    defineComponent,
    ref,
} from 'vue';
import FilterChoice from '../../../components/filter/FilterChoice.vue';
import FilterField from '../../../components/filter/FilterField.vue';
import FilterLayout from '../../../components/filter/FilterLayout.vue';
import FilterRail from '../../../components/filter/FilterRail.vue';
import FilterSearch from '../../../components/filter/FilterSearch.vue';
import {
    FILTER_NAME_SEARCH_FIELDS,
    buildFilterBooleanCondition,
    buildFilterDateConditions,
    buildFilterSearchCondition,
    composeFilters,
} from '../../../composables/filter-condition.ts';
import { useFilterQuery, watchFilterReload } from '../../../composables/filter-query.ts';
import { useTableSort, withSortableColumns } from '../../../composables/table-sort.ts';
import { PATH_SCOPE_QUERY_KEY, usePathScope } from '../../../composables/path-scope.ts';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

const FILTER_KEYS = [
    'q',
    'in',
    'active',
    'builtIn',
    'from',
    'to',
] as const;

const CLIENT_SORT_KEYS = ['name', 'createdAt', 'updatedAt'];

export default defineComponent({
    components: {
        EntityActivity,
        APagination,
        APathTree,
        AEntityDelete,
        AClients,
        FilterChoice,
        FilterField,
        FilterLayout,
        FilterRail,
        FilterSearch,
        VCAlert,
        VCButton,
        VCFormDateRange,
        VCIcon,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const handleDeleted = (e: Client) => {
            emit('deleted', e);
        };

        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);

        // The folder COLUMN is ungated: the `path` relation is deliberately
        // ungated server-side (a folder row is organizational metadata, so a
        // reader of the row may see where it is filed), and the column is the
        // rationale that was granted for. What PATH_READ gates is the folder
        // SELECT and the request behind it, since `GET /paths` IS gated.
        const pathRead = usePermissionCheckState({ name: PermissionName.PATH_READ });
        const hasPathReadPermission = pathRead.allowed;

        const pathScope = usePathScope({
            realmId: realmManagementId,
            enabled: hasPathReadPermission,
            settled: pathRead.settled,
        });

        // `path` is written by the folder scope; naming it here lets Reset
        // clear the folder too and count it as an active filter.
        const filter = useFilterQuery(FILTER_KEYS, [PATH_SCOPE_QUERY_KEY]);
        const sort = useTableSort({
            allowed: CLIENT_SORT_KEYS,
            fallback: [],
            multiple: true,
        });
        const searchEntityNames = useEntityNameSearch();

        const query = computed(() => {
            const values = filter.values.value;

            return defineQuery<Client>({
                filters: composeFilters({
                    realmId: [realmManagementId.value ?? null, null],
                    ...pathScope.filters.value,
                }, [
                    buildFilterSearchCondition({
                        type: EntityType.CLIENT,
                        text: values.q,
                        field: values.in,
                        fields: FILTER_NAME_SEARCH_FIELDS,
                        names: searchEntityNames,
                    }),
                    buildFilterBooleanCondition('active', values.active),
                    buildFilterBooleanCondition('builtIn', values.builtIn),
                    ...buildFilterDateConditions('createdAt', values.from, values.to),
                ]),
                relations: ['path'],
                sorts: sort.sorts.value,
            });
        });

        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.client.getStats(input);

        // The collection reads its base query on every load but does not
        // watch the prop, so a folder resolved after mount or a rail filter
        // needs the list reloaded. Both the tree and a `?path=` deep link
        // land here. A scope still resolving is skipped, so the list is not
        // emptied and refilled on every selection, and a deep link's
        // initial load is held back until the first resolution settles;
        // `reloadCollection` covers a list that is busy when one lands.
        // The reload runs POST flush, and that is the whole reason it works:
        // the collection reads its base query off its own `query` PROP, and
        // a prop is only updated when the parent re-renders. A pre-flush
        // watcher would compose the query the page held BEFORE the folder
        // resolved and the list would come back unnarrowed.
        const collection = ref<{ load: ListLoadFn<EntityListQueryInput<Client>>, busy: boolean } | null>(null);

        watchFilterReload(
            () => [pathScope.filters.value, filter.fingerprint.value, sort.fingerprint.value],
            () => collection.value,
            () => pathScope.pending.value,
        );

        const dateRange = computed<DateRangeValue>({
            get: () => ({
                from: filter.values.value.from || undefined,
                to: filter.values.value.to || undefined,
            }),
            set: (value) => filter.set({ from: value.from ?? '', to: value.to ?? '' }),
        });

        const hasEditPermission = usePermissionCheck({ name: PermissionName.CLIENT_UPDATE });
        const hasDropPermission = usePermissionCheck({ name: PermissionName.CLIENT_DELETE });

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.NAME,
            },
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.ACTIVE,
            },
            {
                namespace: TranslatorTranslationNamespace.CLIENT,
                key: TranslatorTranslationClientKey.AUTH_METHOD,
            },
            {
                namespace: TranslatorTranslationNamespace.CLIENT,
                key: TranslatorTranslationClientKey.AUTH_METHOD_NONE,
            },
            {
                namespace: TranslatorTranslationNamespace.CLIENT,
                key: TranslatorTranslationClientKey.AUTH_METHOD_SECRET,
            },
            {
                namespace: TranslatorTranslationNamespace.CLIENT,
                key: TranslatorTranslationClientKey.AUTH_METHOD_TLS,
            },
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.BUILT_IN,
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
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.PATH,
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.PATH_SCOPE,
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.PATH_SCOPE_ALL,
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.PATH_SCOPE_TRUNCATED,
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.PATH_SCOPE_INCOMPLETE,
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.PATH_SCOPE_FAILED,
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.PATH_SCOPE_MISSING,
            },
            {
                namespace: TranslatorTranslationNamespace.ACTION,
                key: TranslatorTranslationActionKey.RETRY,
            },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.DISPLAY_NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.STATUS },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.INACTIVE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_CUSTOM },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_ORIGIN },
            { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_FROM },
            { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_TO },
            { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_PRESETS },
            { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_LAST_7_DAYS },
            { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_THIS_MONTH },
            { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_THIS_YEAR },
        ]);

        const dateRangePresets = computed(() => createDateRangePresets({
            last7Days: translations.dateRangeLast7Days,
            thisMonth: translations.dateRangeThisMonth,
            thisYear: translations.dateRangeThisYear,
        }));

        const searchFields = computed<FormOption[]>(() => [
            { value: 'name', label: translations.name },
            { value: 'displayName', label: translations.displayName },
        ]);

        const activeOptions = computed<FormOption[]>(() => [
            { value: 'true', label: translations.active },
            { value: 'false', label: translations.inactive },
        ]);

        const originOptions = computed<FormOption[]>(() => [
            { value: 'true', label: translations.builtIn },
            { value: 'false', label: translations.filterCustom },
        ]);

        const pathScopeValue = computed<string | null>({
            get: () => pathScope.path.value,
            set: (value) => pathScope.select(value),
        });

        const columns = computed<TableColumn<Client>[]>(() => withSortableColumns([
            {
                key: 'name',
                label: translations.name,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'path',
                label: translations.path,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'active',
                label: translations.active,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'authMethod',
                label: translations.authMethod,
                headerClass: 'text-center',
                cellClass: 'text-center',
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
        ], CLIENT_SORT_KEYS));

        const authMethodLabel = (method: `${ClientAuthMethod}`) => {
            switch (method) {
                case ClientAuthMethod.SECRET:
                    return translations.authMethodSecret;
                case ClientAuthMethod.TLS:
                    return translations.authMethodTls;
                default:
                    return translations.authMethodNone;
            }
        };

        return {
            sortState: sort.state,
            activeOptions,
            collection,
            columns,
            dateRange,
            dateRangePresets,
            filter,
            filterValues: filter.values,
            filterActive: filter.active,
            originOptions,
            searchFields,
            hasPathReadPermission,
            hasEditPermission,
            hasDropPermission,
            handleDeleted,
            pathScopePending: pathScope.pending,
            pathScopeTruncated: pathScope.truncated,
            pathScopeFailed: pathScope.failed,
            pathScopeMissing: pathScope.missing,
            pathScopeRetry: pathScope.retry,
            pathScopeIncomplete: pathScope.optionsTruncated,
            pathScopePaths: pathScope.options,
            pathScopeValue,
            loadStats,
            query,
            translations,
            authMethodLabel,
            VCLink,
        };
    },
});
</script>
<template>
    <FilterLayout>
        <AClients
            ref="collection"
            :query="query"
            :load-on-setup="!pathScopePending"
            @deleted="handleDeleted"
        >
            <template #header>
                <EntityActivity
                    type="client"
                    :load="loadStats"
                />
                <VCAlert
                    v-if="pathScopeTruncated"
                    color="warning"
                    variant="soft"
                    class="mt-2"
                >
                    {{ translations.pathScopeTruncated }}
                </VCAlert>
                <!-- fail-closed: both list nothing, so the page says why
                         rather than let it read as an empty folder -->
                <VCAlert
                    v-if="pathScopeFailed"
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
                            @click="pathScopeRetry"
                        >
                            {{ translations.retry }}
                        </VCButton>
                    </template>
                </VCAlert>
                <VCAlert
                    v-else-if="pathScopeMissing"
                    color="warning"
                    variant="soft"
                    class="mt-2"
                >
                    {{ translations.pathScopeMissing }}
                </VCAlert>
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
                    <template #cell-path="{ row }">
                        {{ row.path?.path ?? '' }}
                    </template>
                    <template #cell-active="{ row }">
                        <VCIcon
                            :name="row.active ? 'fa6-solid:check' : 'fa6-solid:xmark'"
                            :class="row.active ? 'text-success-600' : 'text-error-600'"
                        />
                    </template>
                    <template #cell-authMethod="{ row }">
                        {{ authMethodLabel(row.authMethod) }}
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
                            :to="hasEditPermission ? `/clients/${row.id}` : undefined"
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
                            entity-type="client"
                            :with-text="false"
                            :disabled="!hasDropPermission"
                            @deleted="props.deleted"
                        />
                    </template>
                </VCTable>
            </template>
        </AClients>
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
                <FilterField
                    v-if="hasPathReadPermission"
                    :label="translations.pathScope"
                >
                    <div
                        v-if="pathScopeValue"
                        class="flex justify-end"
                    >
                        <VCButton
                            size="sm"
                            color="primary"
                            variant="outline"
                            @click="pathScopeValue = null"
                        >
                            {{ translations.pathScopeAll }}
                        </VCButton>
                    </div>
                    <APathTree
                        v-model="pathScopeValue"
                        :paths="pathScopePaths"
                    />
                    <VCAlert
                        v-if="pathScopeIncomplete"
                        color="warning"
                        variant="soft"
                    >
                        {{ translations.pathScopeIncomplete }}
                    </VCAlert>
                </FilterField>
                <FilterField :label="translations.status">
                    <FilterChoice
                        :model-value="filterValues.active"
                        :options="activeOptions"
                        :label="translations.status"
                        @update:model-value="filter.set({ active: $event })"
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
                <FilterField :label="translations.createdAt">
                    <VCFormDateRange
                        v-model="dateRange"
                        :presets="dateRangePresets"
                        :from-label="translations.dateRangeFrom"
                        :to-label="translations.dateRangeTo"
                        :presets-label="translations.dateRangePresets"
                    />
                </FilterField>
            </FilterRail>
        </template>
    </FilterLayout>
</template>
