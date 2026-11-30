<script lang="ts">

import { and, defineQuery } from '@rapiq/core';
import type { Event as EventEntity } from '@authup/core-kit';
import {
    EntityType,
    EventScope,
    PermissionName,
} from '@authup/core-kit';
import {
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { EntityListQueryInput, ListLoadFn } from '@authup/client-web-kit';
import {
    AEvents,
    APagination,
    injectStore,
    useEntityNameSearch,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import { storeToRefs } from 'pinia';
import { VCFormDateRange } from '@vuecs/forms';
import type { FormOption } from '@vuecs/forms';
import {
    computed,
    defineComponent,
    ref,
} from 'vue';
import {
    AFilterChoice,
    AFilterField,
    AFilterLayout,
    AFilterRail,
    AFilterSearch,
    AFilterSelect,
    buildFilterDateConditions,
    buildFilterSearchCondition,
    buildFilterValueCondition,
    compactConditions,
    useClientFilterOptions,
    useFilterQuery,
    useTableSort,
    watchFilterReload,
} from '@authup/client-web-admin-kit';
import EventTable from '../../../components/event/EventTable.vue';
import { EVENT_SORT_KEYS, useEventRail } from '../../../composables/event-list.ts';

/** The event fields a search may target alone: each leads an index. */
const EVENT_SEARCH_FIELDS = ['actorName', 'requestIpAddress'];

const FILTER_KEYS = [
    'q',
    'in',
    'from',
    'to',
    'scope',
    'event',
    'actor',
    'ref',
    'client',
] as const;

export default defineComponent({
    components: {
        APagination,
        AEvents,
        AFilterChoice,
        AFilterField,
        AFilterLayout,
        AFilterRail,
        AFilterSearch,
        AFilterSelect,
        EventTable,
        VCFormDateRange,
    },
    emits: ['failed'],
    setup(_props, { emit }) {
        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);

        const filter = useFilterQuery(FILTER_KEYS);
        const sort = useTableSort({
            allowed: EVENT_SORT_KEYS,
            fallback: [{ key: 'createdAt', direction: 'desc' }],
        });
        const searchEntityNames = useEntityNameSearch();

        const query = computed(() => {
            const values = filter.values.value;

            const conditions = compactConditions([
                buildFilterSearchCondition({
                    type: EntityType.EVENT,
                    text: values.q,
                    field: values.in,
                    fields: EVENT_SEARCH_FIELDS,
                    names: searchEntityNames,
                }),
                ...buildFilterDateConditions('createdAt', values.from, values.to),
                buildFilterValueCondition('scope', values.scope),
                buildFilterValueCondition('name', values.event),
                buildFilterValueCondition('actorType', values.actor),
                buildFilterValueCondition('refType', values.ref),
                buildFilterValueCondition('clientId', values.client),
            ]);

            return defineQuery<EventEntity>({
                sorts: sort.sorts.value,
                ...(conditions.length > 0 ? { filters: conditions.length === 1 ? conditions[0] : and(...conditions) } : {}),
            });
        });

        const collection = ref<{ load: ListLoadFn<EntityListQueryInput<EventEntity>>, busy: boolean } | null>(null);

        watchFilterReload(query, () => collection.value);

        const {
            dateRange,
            dateRangePresets,
            eventOptions,
            refOptions,
            translations: railTranslations,
        } = useEventRail(filter);

        const hasClientReadPermission = usePermissionCheck({ name: PermissionName.CLIENT_READ });
        const clientOptions = useClientFilterOptions({
            realmId: realmManagementId,
            enabled: hasClientReadPermission,
        });

        const pageTranslations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.ACTOR },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.IP_ADDRESS },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.SCOPE },
        ]);

        const translations = computed(() => ({ ...railTranslations, ...pageTranslations }));

        const searchFields = computed<FormOption[]>(() => [
            { value: 'actorName', label: pageTranslations.actor },
            { value: 'requestIpAddress', label: pageTranslations.ipAddress },
        ]);

        const scopeOptions : FormOption[] = Object.values(EventScope)
            .map((value) => ({ value, label: value }));

        const actorOptions = computed<FormOption[]>(() => [
            { value: 'user', label: railTranslations.user },
            { value: 'client', label: railTranslations.client },
        ]);

        return {
            actorOptions,
            clientOptions,
            collection,
            dateRange,
            dateRangePresets,
            eventOptions,
            filter,
            filterValues: filter.values,
            filterActive: filter.active,
            handleFailed,
            query,
            sortState: sort.state,
            refOptions,
            scopeOptions,
            searchFields,
            translations,
        };
    },
});
</script>
<template>
    <AFilterLayout>
        <AEvents
            ref="collection"
            :query="query"
            @failed="handleFailed"
        >
            <template #footer="props">
                <APagination
                    :busy="props.busy"
                    :meta="props.meta"
                    :load="props.load"
                />
            </template>
            <template #body="props">
                <EventTable
                    v-model:sort="sortState"
                    :data="props.data"
                    :busy="props.busy"
                />
            </template>
        </AEvents>
        <template #filters>
            <AFilterRail
                :active="filterActive"
                @reset="filter.reset"
            >
                <AFilterSearch
                    :model-value="filterValues.q"
                    :field="filterValues.in"
                    :fields="searchFields"
                    :default-field-label="translations.event"
                    @update:model-value="filter.set({ q: $event })"
                    @update:field="filter.set({ in: $event })"
                />
                <AFilterField :label="translations.createdAt">
                    <VCFormDateRange
                        v-model="dateRange"
                        :presets="dateRangePresets"
                        :from-label="translations.dateRangeFrom"
                        :to-label="translations.dateRangeTo"
                        :presets-label="translations.dateRangePresets"
                    />
                </AFilterField>
                <AFilterField :label="translations.scope">
                    <AFilterChoice
                        :model-value="filterValues.scope"
                        :options="scopeOptions"
                        :label="translations.scope"
                        @update:model-value="filter.set({ scope: $event })"
                    />
                </AFilterField>
                <AFilterField :label="translations.event">
                    <AFilterSelect
                        :model-value="filterValues.event"
                        :options="eventOptions"
                        :label="translations.event"
                        @update:model-value="filter.set({ event: $event })"
                    />
                </AFilterField>
                <AFilterField :label="translations.actor">
                    <AFilterChoice
                        :model-value="filterValues.actor"
                        :options="actorOptions"
                        :label="translations.actor"
                        @update:model-value="filter.set({ actor: $event })"
                    />
                </AFilterField>
                <AFilterField :label="translations.ref">
                    <AFilterSelect
                        :model-value="filterValues.ref"
                        :options="refOptions"
                        :label="translations.ref"
                        @update:model-value="filter.set({ ref: $event })"
                    />
                </AFilterField>
                <AFilterField
                    v-if="clientOptions.length > 0"
                    :label="translations.client"
                >
                    <AFilterSelect
                        :model-value="filterValues.client"
                        :options="clientOptions"
                        :label="translations.client"
                        @update:model-value="filter.set({ client: $event })"
                    />
                </AFilterField>
            </AFilterRail>
        </template>
    </AFilterLayout>
</template>
