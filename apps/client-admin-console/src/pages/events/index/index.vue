<script lang="ts">

import type { ICondition } from '@rapiq/core';
import {
    and,
    defineQuery,
    gte,
    lte,
} from '@rapiq/core';
import type { Event as EventEntity } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
    TranslatorTranslationVuecsKey,
} from '@authup/i18n';
import type { EntityListQueryInput, ListLoadFn } from '@authup/client-web-kit';
import {
    AEvents,
    APagination,
    ASearch,
    ATitle,
    useEntityNameTranslator,
    useTranslations,
} from '@authup/client-web-kit';
import { VCButton } from '@vuecs/button';
import { VCFormDateRange, createDateRangePresets, fromDateInput } from '@vuecs/forms';
import type { DateRangeValue } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import type { TableColumn } from '@vuecs/table';
import {
    computed,
    defineComponent,
    ref,
    watch,
} from 'vue';
import { reloadCollection } from '../../../composables/path-scope.ts';

export default defineComponent({
    components: {
        ATitle,
        APagination,
        ASearch,
        AEvents,
        VCButton,
        VCFormDateRange,
        VCIcon,
    },
    emits: ['failed'],
    setup(_props, { emit }) {
        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        // Calendar days of the browser's timezone. A cleared or invalid side
        // adds no bound.
        const dateRange = ref<DateRangeValue>({});

        const bounds = computed(() => ({
            from: fromDateInput(dateRange.value.from, 'start'),
            to: fromDateInput(dateRange.value.to, 'end'),
        }));

        const query = computed(() => {
            const conditions : ICondition[] = [];

            if (bounds.value.from) {
                conditions.push(gte<EventEntity>('createdAt', bounds.value.from));
            }

            if (bounds.value.to) {
                conditions.push(lte<EventEntity>('createdAt', bounds.value.to));
            }

            return defineQuery<EventEntity>({
                sorts: { createdAt: 'DESC' },
                ...(conditions.length > 0 ? { filters: and(...conditions) } : {}),
            });
        });

        // The range narrows the collection's BASE query, which the
        // collection reads on every load but does not watch. POST flush:
        // the collection reads the `query` PROP, updated only once this
        // page re-rendered. The reload starts at the first page and keeps
        // the search; a change that moves no bound reloads nothing.
        const collection = ref<{ load: ListLoadFn<EntityListQueryInput<EventEntity>>, busy: boolean } | null>(null);

        watch(() => `${bounds.value.from ?? ''}/${bounds.value.to ?? ''}`, () => {
            reloadCollection(() => collection.value);
        }, { flush: 'post' });

        const translateEntityName = useEntityNameTranslator();
        const eventLabel = (row: EventEntity) => translateEntityName(EntityType.EVENT, row);

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.NAME,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.REF,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.ACTOR,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.IP_ADDRESS,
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
                namespace: TranslatorTranslationNamespace.VUECS,
                key: TranslatorTranslationVuecsKey.DATE_RANGE_FROM,
            },
            {
                namespace: TranslatorTranslationNamespace.VUECS,
                key: TranslatorTranslationVuecsKey.DATE_RANGE_TO,
            },
            {
                namespace: TranslatorTranslationNamespace.VUECS,
                key: TranslatorTranslationVuecsKey.DATE_RANGE_PRESETS,
            },
            {
                namespace: TranslatorTranslationNamespace.VUECS,
                key: TranslatorTranslationVuecsKey.DATE_RANGE_LAST_7_DAYS,
            },
            {
                namespace: TranslatorTranslationNamespace.VUECS,
                key: TranslatorTranslationVuecsKey.DATE_RANGE_THIS_MONTH,
            },
            {
                namespace: TranslatorTranslationNamespace.VUECS,
                key: TranslatorTranslationVuecsKey.DATE_RANGE_THIS_YEAR,
            },
        ]);

        const dateRangePresets = computed(() => createDateRangePresets({
            last7Days: translations.dateRangeLast7Days,
            thisMonth: translations.dateRangeThisMonth,
            thisYear: translations.dateRangeThisYear,
        }));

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
            collection,
            columns,
            dateRange,
            dateRangePresets,
            eventLabel,
            handleFailed,
            query,
            shortenId,
            translations,
            VCLink,
        };
    },
});
</script>
<template>
    <AEvents
        ref="collection"
        :query="query"
        @failed="handleFailed"
    >
        <template #header="props">
            <ATitle />
            <ASearch
                :load="props.load"
                :busy="props.busy"
            />
            <VCFormDateRange
                v-model="dateRange"
                class="mb-3"
                :presets="dateRangePresets"
                :from-label="translations.dateRangeFrom"
                :to-label="translations.dateRangeTo"
                :presets-label="translations.dateRangePresets"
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
</template>
