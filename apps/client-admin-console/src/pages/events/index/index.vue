<script lang="ts">

import { and, defineQuery, inArray } from '@rapiq/core';
import type { Event as EventEntity } from '@authup/core-kit';
import {
    EntityType,
    EventName,
    EventRefType,
    EventScope,
    PermissionName,
} from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
    TranslatorTranslationVuecsKey,
} from '@authup/i18n';
import type { EntityListQueryInput, ListLoadFn } from '@authup/client-web-kit';
import {
    AEvents,
    APagination,
    ATitle,
    injectStore,
    useEntityNameSearch,
    useEntityNameTranslator,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import { storeToRefs } from 'pinia';
import { VCButton } from '@vuecs/button';
import {
    VCFormCheckbox,
    VCFormDateRange,
    createDateRangePresets,
} from '@vuecs/forms';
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
import FilterSelect from '../../../components/filter/FilterSelect.vue';
import {
    buildFilterDateConditions,
    buildFilterSearchCondition,
    buildFilterValueCondition,
    compactConditions,
} from '../../../composables/filter-condition.ts';
import { useClientFilterOptions } from '../../../composables/filter-options.ts';
import { useFilterQuery, watchFilterReload } from '../../../composables/filter-query.ts';

/** The events an operator looks for first: refusals and detected attacks. */
const EVENT_FAILURE_NAMES : string[] = [
    EventName.LOGIN_FAILED,
    EventName.AUTHORIZE_FAILED,
    EventName.MFA_CHALLENGE_FAILED,
    EventName.REFRESH_REPLAY_DETECTED,
    EventName.BACKCHANNEL_LOGOUT_FAILED,
];

const FILTER_KEYS = [
    'q',
    'in',
    'from',
    'to',
    'failures',
    'scope',
    'event',
    'actor',
    'ref',
    'client',
] as const;

export default defineComponent({
    components: {
        ATitle,
        APagination,
        AEvents,
        FilterChoice,
        FilterField,
        FilterLayout,
        FilterRail,
        FilterSearch,
        FilterSelect,
        VCButton,
        VCFormCheckbox,
        VCFormDateRange,
        VCIcon,
    },
    emits: ['failed'],
    setup(_props, { emit }) {
        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);

        const filter = useFilterQuery(FILTER_KEYS);
        const searchEntityNames = useEntityNameSearch();

        const query = computed(() => {
            const values = filter.values.value;

            const conditions = compactConditions([
                buildFilterSearchCondition({
                    type: EntityType.EVENT,
                    text: values.q,
                    field: values.in,
                    names: values.in ? [] : searchEntityNames(EntityType.EVENT, values.q),
                }),
                ...buildFilterDateConditions('createdAt', values.from, values.to),
                values.failures === 'true' ? inArray('name', EVENT_FAILURE_NAMES) : undefined,
                buildFilterValueCondition('scope', values.scope),
                buildFilterValueCondition('name', values.event),
                buildFilterValueCondition('actorType', values.actor),
                buildFilterValueCondition('refType', values.ref),
                buildFilterValueCondition('clientId', values.client),
            ]);

            return defineQuery<EventEntity>({
                sorts: { createdAt: 'DESC' },
                ...(conditions.length > 0 ? { filters: and(...conditions) } : {}),
            });
        });

        const collection = ref<{ load: ListLoadFn<EntityListQueryInput<EventEntity>>, busy: boolean } | null>(null);

        watchFilterReload(filter.fingerprint, () => collection.value);

        const dateRange = computed<DateRangeValue>({
            get: () => ({
                from: filter.values.value.from || undefined,
                to: filter.values.value.to || undefined,
            }),
            set: (value) => filter.set({ from: value.from ?? '', to: value.to ?? '' }),
        });

        const failuresOnly = computed<boolean>({
            get: () => filter.values.value.failures === 'true',
            set: (value) => filter.set({ failures: value ? 'true' : '' }),
        });

        const translateEntityName = useEntityNameTranslator();
        const eventLabel = (row: Pick<EventEntity, 'name'>) => translateEntityName(EntityType.EVENT, row as EventEntity);

        const hasClientReadPermission = usePermissionCheck({ name: PermissionName.CLIENT_READ });
        const clientOptions = useClientFilterOptions({
            realmId: realmManagementId,
            enabled: hasClientReadPermission,
        });

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.REF },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.ACTOR },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.IP_ADDRESS },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.USER_AGENT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.SCOPE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_FAILURES_ONLY },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_REQUEST_PATH },
            {
                namespace: TranslatorTranslationNamespace.ENTITY, 
                key: TranslatorTranslationEntityKey.EVENT, 
                count: 1, 
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY, 
                key: TranslatorTranslationEntityKey.CLIENT, 
                count: 1, 
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY, 
                key: TranslatorTranslationEntityKey.USER, 
                count: 1, 
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY, 
                key: TranslatorTranslationEntityKey.SESSION, 
                count: 1, 
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY, 
                key: TranslatorTranslationEntityKey.IDENTITY_PROVIDER_ACCOUNT, 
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

        const searchFields = computed<FormOption[]>(() => [
            { value: 'actorName', label: translations.actor },
            { value: 'requestIpAddress', label: translations.ipAddress },
            { value: 'requestUserAgent', label: translations.userAgent },
            { value: 'requestPath', label: translations.filterRequestPath },
        ]);

        const scopeOptions : FormOption[] = Object.values(EventScope)
            .map((value) => ({ value, label: value }));

        const eventOptions = computed<FormOption[]>(() => Object.values(EventName)
            .map((value) => ({ value, label: eventLabel({ name: value }) }))
            .sort((a, b) => a.label.localeCompare(b.label)));

        const actorOptions = computed<FormOption[]>(() => [
            { value: 'user', label: translations.user },
            { value: 'client', label: translations.client },
        ]);

        const refOptions = computed<FormOption[]>(() => [
            { value: EventRefType.SESSION, label: translations.session },
            { value: EventRefType.USER, label: translations.user },
            { value: EventRefType.CLIENT, label: translations.client },
            { value: EventRefType.USER_AUTHENTICATOR, label: EventRefType.USER_AUTHENTICATOR },
            { value: EventRefType.IDENTITY_PROVIDER_ACCOUNT, label: translations.identityProviderAccount },
        ]);

        const columns = computed<TableColumn<EventEntity>[]>(() => [
            {
                key: 'name',
                label: translations.name,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'ref',
                label: translations.ref,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'actor',
                label: translations.actor,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'requestIpAddress',
                label: translations.ipAddress,
                headerClass: 'text-left',
                cellClass: 'text-left',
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
        ]);

        const shortenId = (id: string) => (id.length > 8 ? `${id.slice(0, 8)}…` : id);

        return {
            actorOptions,
            clientOptions,
            collection,
            columns,
            dateRange,
            dateRangePresets,
            eventLabel,
            eventOptions,
            failuresOnly,
            filter,
            filterValues: filter.values,
            filterActive: filter.active,
            handleFailed,
            query,
            refOptions,
            scopeOptions,
            searchFields,
            shortenId,
            translations,
            VCLink,
        };
    },
});
</script>
<template>
    <FilterLayout>
        <AEvents
            ref="collection"
            :query="query"
            @failed="handleFailed"
        >
            <template #header>
                <ATitle />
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
                    :data="props.data"
                    :columns="columns"
                    :busy="props.busy"
                >
                    <template #cell-name="{ row }">
                        <div class="leading-tight">
                            {{ eventLabel(row) }}
                            <div class="text-xs text-fg-muted">
                                {{ row.scope }}.{{ row.name }}
                            </div>
                        </div>
                    </template>
                    <template #cell-ref="{ row }">
                        <div
                            v-if="row.refType"
                            class="leading-tight"
                        >
                            {{ row.refType }}
                            <div
                                v-if="row.refId"
                                class="text-xs text-fg-muted font-mono"
                                :title="row.refId"
                            >
                                {{ shortenId(row.refId) }}
                            </div>
                        </div>
                        <span v-else>&ndash;</span>
                    </template>
                    <template #cell-actor="{ row }">
                        <div
                            v-if="row.actorName || row.actorId"
                            class="leading-tight"
                        >
                            {{ row.actorName ?? row.actorId }}
                            <div
                                v-if="row.actorType"
                                class="text-xs text-fg-muted"
                            >
                                {{ row.actorType }}
                            </div>
                        </div>
                        <span v-else>&ndash;</span>
                    </template>
                    <template #cell-requestIpAddress="{ row }">
                        <span v-if="row.requestIpAddress">{{ row.requestIpAddress }}</span>
                        <span v-else>&ndash;</span>
                    </template>
                    <template #cell-createdAt="{ row }">
                        <VCTimeago :datetime="row.createdAt" />
                    </template>
                    <template #cell-options="{ row }">
                        <VCButton
                            :as="VCLink"
                            :to="'/events/'+ row.id"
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
                    </template>
                </VCTable>
            </template>
        </AEvents>
        <template #filters>
            <FilterRail
                :active="filterActive"
                @reset="filter.reset"
            >
                <FilterSearch
                    :model-value="filterValues.q"
                    :field="filterValues.in"
                    :fields="searchFields"
                    :default-field-label="translations.event"
                    @update:model-value="filter.set({ q: $event })"
                    @update:field="filter.set({ in: $event })"
                />
                <FilterField :label="translations.createdAt">
                    <VCFormDateRange
                        v-model="dateRange"
                        :presets="dateRangePresets"
                        :from-label="translations.dateRangeFrom"
                        :to-label="translations.dateRangeTo"
                        :presets-label="translations.dateRangePresets"
                    />
                </FilterField>
                <VCFormCheckbox
                    v-model="failuresOnly"
                    :label-content="translations.filterFailuresOnly"
                />
                <FilterField :label="translations.scope">
                    <FilterChoice
                        :model-value="filterValues.scope"
                        :options="scopeOptions"
                        :label="translations.scope"
                        @update:model-value="filter.set({ scope: $event })"
                    />
                </FilterField>
                <FilterField :label="translations.event">
                    <FilterSelect
                        :model-value="filterValues.event"
                        :options="eventOptions"
                        :label="translations.event"
                        @update:model-value="filter.set({ event: $event })"
                    />
                </FilterField>
                <FilterField :label="translations.actor">
                    <FilterChoice
                        :model-value="filterValues.actor"
                        :options="actorOptions"
                        :label="translations.actor"
                        @update:model-value="filter.set({ actor: $event })"
                    />
                </FilterField>
                <FilterField :label="translations.ref">
                    <FilterSelect
                        :model-value="filterValues.ref"
                        :options="refOptions"
                        :label="translations.ref"
                        @update:model-value="filter.set({ ref: $event })"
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
            </FilterRail>
        </template>
    </FilterLayout>
</template>
