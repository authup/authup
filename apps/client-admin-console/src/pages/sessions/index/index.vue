<script lang="ts">
import {
    and,
    defineQuery,
    gte,
    lte,
} from '@rapiq/core';
import type { ICondition } from '@rapiq/core';
import type { Session } from '@authup/core-kit';
import { PermissionName } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
    TranslatorTranslationVuecsKey,
} from '@authup/i18n';
import type { EntityListQueryInput, ListLoadFn } from '@authup/client-web-kit';
import {
    AEntityDelete,
    APagination,
    ASessions,
    injectHTTPClient,
    injectStore,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import { storeToRefs } from 'pinia';
import type { TableColumn } from '@vuecs/table';
import type { DateRangeValue, FormOption } from '@vuecs/forms';
import {
    VCFormCheckbox,
    VCFormDateRange,
    createDateRangePresets,
} from '@vuecs/forms';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { computed, defineComponent, ref } from 'vue';
import FilterChoice from '../../../components/filter/FilterChoice.vue';
import FilterField from '../../../components/filter/FilterField.vue';
import FilterLayout from '../../../components/filter/FilterLayout.vue';
import FilterRail from '../../../components/filter/FilterRail.vue';
import FilterSelect from '../../../components/filter/FilterSelect.vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';
import {
    buildFilterDateConditions,
    buildFilterValueCondition,
    composeFilters,
} from '../../../composables/filter-condition.ts';
import { useClientFilterOptions } from '../../../composables/filter-options.ts';
import { useFilterQuery, watchFilterReload } from '../../../composables/filter-query.ts';
import { useTableSort, withSortableColumns } from '../../../composables/table-sort.ts';

const FILTER_KEYS = [
    'kind',
    'client',
    'from',
    'to',
    'expiring',
] as const;

const SESSION_SORT_KEYS = ['seenAt', 'expiresAt'];

/** How far ahead "expiring soon" looks. */
const EXPIRING_SOON_WINDOW = 24 * 60 * 60 * 1000;

/** Sessions that have not expired yet and will within the window. */
function buildExpiringSoonCondition() : ICondition {
    const now = new Date();

    return and(
        gte('expiresAt', now.toISOString()),
        lte('expiresAt', new Date(now.getTime() + EXPIRING_SOON_WINDOW).toISOString()),
    );
}

export default defineComponent({
    components: {
        EntityActivity,
        AEntityDelete,
        APagination,
        ASessions,
        FilterChoice,
        FilterField,
        FilterLayout,
        FilterRail,
        FilterSelect,
        VCButton,
        VCFormCheckbox,
        VCFormDateRange,
        VCIcon,
        VCLink,
    },
    emits: ['failed'],
    setup(_props, { emit }) {
        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        const store = injectStore();
        const { realmManagementId, sessionId } = storeToRefs(store);

        const filter = useFilterQuery(FILTER_KEYS);
        const sort = useTableSort({
            allowed: SESSION_SORT_KEYS,
            fallback: [{ key: 'seenAt', direction: 'desc' }],
        });

        // The expiry window is taken when the query is composed, so a reload
        // through a filter change moves it along.
        const query = computed(() => {
            const values = filter.values.value;

            return defineQuery<Session>({
                filters: composeFilters({ realmId: realmManagementId.value ?? null }, [
                    buildFilterValueCondition('subKind', values.kind),
                    buildFilterValueCondition('clientId', values.client),
                    ...buildFilterDateConditions('seenAt', values.from, values.to),
                    values.expiring === 'true' ? buildExpiringSoonCondition() : undefined,
                ]),
                relations: ['user', 'client'],
                sorts: sort.sorts.value,
            });
        });

        const collection = ref<{ load: ListLoadFn<EntityListQueryInput<Session>>, busy: boolean } | null>(null);

        watchFilterReload(() => [filter.fingerprint.value, sort.fingerprint.value], () => collection.value);

        const dateRange = computed<DateRangeValue>({
            get: () => ({
                from: filter.values.value.from || undefined,
                to: filter.values.value.to || undefined,
            }),
            set: (value) => filter.set({ from: value.from ?? '', to: value.to ?? '' }),
        });

        const expiringSoon = computed<boolean>({
            get: () => filter.values.value.expiring === 'true',
            set: (value) => filter.set({ expiring: value ? 'true' : '' }),
        });

        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.session.getStats(input);

        const hasDropPermission = usePermissionCheck({ name: PermissionName.SESSION_DELETE });
        const hasUserReadPermission = usePermissionCheck({ name: PermissionName.USER_READ });
        const hasClientReadPermission = usePermissionCheck({ name: PermissionName.CLIENT_READ });

        const clientOptions = useClientFilterOptions({
            realmId: realmManagementId,
            enabled: hasClientReadPermission,
        });

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.SUBJECT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.AUTH_METHOD },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.IP_ADDRESS },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.USER_AGENT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.SEEN_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.EXPIRES_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.MFA_AT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_CURRENT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_EXPIRING_SOON },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.USER,
                count: 1,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.CLIENT,
                count: 1,
            },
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

        const subjectKindOptions = computed<FormOption[]>(() => [
            { value: 'user', label: translations.user },
            { value: 'client', label: translations.client },
        ]);

        const columns = computed<TableColumn<Session>[]>(() => withSortableColumns([
            {
                key: 'subject',
                label: translations.subject,
                headerClass: 'text-left',
                cellClass: 'text-left whitespace-nowrap',
            },
            {
                key: 'authMethod',
                label: translations.authMethod,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'ipAddress',
                label: translations.ipAddress,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'userAgent',
                label: translations.userAgent,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'seenAt',
                label: translations.seenAt,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'expiresAt',
                label: translations.expiresAt,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'options',
                label: '',
                cellClass: 'text-center',
            },
        ], SESSION_SORT_KEYS));

        return {
            clientOptions,
            collection,
            dateRange,
            dateRangePresets,
            expiringSoon,
            filter,
            filterActive: filter.active,
            filterValues: filter.values,
            loadStats,
            query,
            columns,
            sortState: sort.state,
            handleFailed,
            hasDropPermission,
            hasUserReadPermission,
            hasClientReadPermission,
            translations,
            sessionId,
            subjectKindOptions,
            VCLink,
        };
    },
});
</script>
<template>
    <FilterLayout>
        <ASessions
            ref="collection"
            :query="query"
            :body="{ tag: 'div' }"
            :footer="true"
            @failed="handleFailed"
        >
            <template #header>
                <EntityActivity
                    type="session"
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
                >
                    <template #cell-subject="{ row }">
                        <VCIcon
                            :name="row.subKind === 'client' ? 'fa6-solid:cube' : 'fa6-solid:user'"
                            class="me-1 text-fg-muted"
                        />
                        <template v-if="row.userId">
                            <VCLink
                                v-if="hasUserReadPermission"
                                :to="`/users/${row.userId}`"
                            >
                                {{ row.user?.name ?? row.sub }}
                            </VCLink>
                            <span
                                v-else
                                class="break-all"
                            >{{ row.user?.name ?? row.sub }}</span>
                        </template>
                        <template v-else-if="row.clientId">
                            <VCLink
                                v-if="hasClientReadPermission"
                                :to="`/clients/${row.clientId}`"
                            >
                                {{ row.client?.name ?? row.sub }}
                            </VCLink>
                            <span
                                v-else
                                class="break-all"
                            >{{ row.client?.name ?? row.sub }}</span>
                        </template>
                        <span
                            v-else
                            class="font-mono"
                        >{{ row.sub }}</span>
                    </template>
                    <template #cell-authMethod="{ row }">
                        <span
                            v-if="row.authMethod"
                            class="font-mono"
                        >{{ row.authMethod }}</span>
                        <span v-else>&ndash;</span>
                        <VCIcon
                            v-if="row.mfaAt"
                            name="fa6-solid:shield-halved"
                            class="ms-1 text-success-600"
                            :title="translations.mfaAt"
                        />
                    </template>
                    <template #cell-userAgent="{ row }">
                        <span :title="row.userAgent">{{ row.userAgent }}</span>
                    </template>
                    <template #cell-seenAt="{ row }">
                        <VCTimeago
                            v-if="row.seenAt"
                            :datetime="row.seenAt"
                        />
                        <span v-else>&ndash;</span>
                    </template>
                    <template #cell-expiresAt="{ row }">
                        <VCTimeago :datetime="row.expiresAt" />
                    </template>
                    <template #cell-options="{ row }">
                        <VCButton
                            :as="VCLink"
                            :to="`/sessions/${row.id}`"
                            :aria-label="translations.details"
                            :title="translations.details"
                            size="sm"
                            color="primary"
                            variant="outline"
                        >
                            <template #leading>
                                <VCIcon name="fa6-solid:bars" />
                            </template>
                        </VCButton>
                        <span
                            v-if="row.id === sessionId"
                            class="ms-2 inline-flex items-center rounded-full bg-primary-600/10 px-2 py-0.5 text-xs font-medium text-primary-600"
                        >
                            {{ translations.sessionCurrent }}
                        </span>
                        <AEntityDelete
                            v-else
                            :entity-id="row.id"
                            entity-type="session"
                            :with-text="false"
                            :disabled="!hasDropPermission"
                            class="ms-2"
                            @deleted="props.deleted"
                            @failed="handleFailed"
                        />
                    </template>
                </VCTable>
            </template>
        </ASessions>
        <template #filters>
            <FilterRail
                :active="filterActive"
                @reset="filter.reset"
            >
                <FilterField :label="translations.subject">
                    <FilterChoice
                        :model-value="filterValues.kind"
                        :options="subjectKindOptions"
                        :label="translations.subject"
                        @update:model-value="filter.set({ kind: $event })"
                    />
                </FilterField>
                <FilterField
                    v-if="clientOptions.length > 0"
                    :label="translations.client"
                >
                    <FilterSelect
                        :model-value="filterValues.client"
                        :options="clientOptions"
                        :label="translations.client"
                        @update:model-value="filter.set({ client: $event })"
                    />
                </FilterField>
                <FilterField :label="translations.seenAt">
                    <VCFormDateRange
                        v-model="dateRange"
                        :presets="dateRangePresets"
                        :from-label="translations.dateRangeFrom"
                        :to-label="translations.dateRangeTo"
                        :presets-label="translations.dateRangePresets"
                    />
                </FilterField>
                <VCFormCheckbox
                    v-model="expiringSoon"
                    :label-content="translations.filterExpiringSoon"
                />
            </FilterRail>
        </template>
    </FilterLayout>
</template>
