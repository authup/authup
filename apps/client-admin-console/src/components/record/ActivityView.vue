<script lang="ts">
import { defineQuery } from '@rapiq/core';
import type { Event as EventEntity } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import type { EntityListQueryInput, ListLoadFn } from '@authup/client-web-kit';
import { AEvents, APagination } from '@authup/client-web-kit';
import {
    AFilterField,
    AFilterLayout,
    AFilterRail,
    AFilterSelect,
    buildFilterDateConditions,
    buildFilterValueCondition,
    composeFilters,
    useFilterQuery,
    useTableSort,
    watchFilterReload,
} from '@authup/client-web-admin-kit';
import { VCFormDateRange } from '@vuecs/forms';
import type { PropType } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import EventTable from '../event/EventTable.vue';
import { buildActivityFilters } from '../../config/layout/activity.ts';
import type { ActivityDirection } from '../../config/layout/types.ts';
import { EVENT_SORT_KEYS, useEventRail } from '../../composables/event-list.ts';

type FilterKey = 'from' | 'to' | 'event' | 'ref';

// The ref filter narrows the actions only: in changes mode a stray ?ref is no filter.
const FILTER_KEYS : Record<ActivityDirection, FilterKey[]> = {
    changes: ['from', 'to', 'event'],
    actions: ['from', 'to', 'event', 'ref'],
};

export default defineComponent({
    components: {
        AEvents,
        AFilterField,
        AFilterLayout,
        AFilterRail,
        AFilterSelect,
        APagination,
        EventTable,
        VCFormDateRange,
    },
    props: {
        entity: {
            type: Object as PropType<{ id: string }>,
            required: true,
        },
        /** The `EntityType` value of the record: what events reference, or who acts. */
        entityType: {
            type: String as PropType<`${EntityType}`>,
            required: true,
        },
        direction: {
            type: String as PropType<ActivityDirection>,
            default: 'changes',
        },
    },
    emits: ['failed'],
    setup(props, { emit }) {
        const filter = useFilterQuery<FilterKey>(FILTER_KEYS[props.direction]);
        const sort = useTableSort({
            allowed: EVENT_SORT_KEYS,
            fallback: [{ key: 'createdAt', direction: 'desc' }],
        });

        const query = computed(() => {
            const values = filter.values.value;

            return defineQuery<EventEntity>({
                sorts: sort.sorts.value,
                filters: composeFilters(
                    buildActivityFilters(props.direction, props.entityType, props.entity.id),
                    [
                        ...buildFilterDateConditions('createdAt', values.from, values.to),
                        buildFilterValueCondition('name', values.event),
                        props.direction === 'actions' ? buildFilterValueCondition('refType', values.ref) : undefined,
                    ],
                ),
            });
        });

        const collection = ref<{ load: ListLoadFn<EntityListQueryInput<EventEntity>>, busy: boolean } | null>(null);

        watchFilterReload(query, () => collection.value);

        const {
            dateRange,
            dateRangePresets,
            eventOptions,
            refOptions,
            translations,
        } = useEventRail(filter);

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        return {
            collection,
            dateRange,
            dateRangePresets,
            eventOptions,
            filter,
            filterActive: filter.active,
            filterValues: filter.values,
            showRef: computed(() => props.direction === 'actions'),
            handleFailed,
            query,
            refOptions,
            sortState: sort.state,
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
                <AFilterField :label="translations.createdAt">
                    <VCFormDateRange
                        v-model="dateRange"
                        :presets="dateRangePresets"
                        :from-label="translations.dateRangeFrom"
                        :to-label="translations.dateRangeTo"
                        :presets-label="translations.dateRangePresets"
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
                <AFilterField
                    v-if="showRef"
                    :label="translations.ref"
                >
                    <AFilterSelect
                        :model-value="filterValues.ref"
                        :options="refOptions"
                        :label="translations.ref"
                        @update:model-value="filter.set({ ref: $event })"
                    />
                </AFilterField>
            </AFilterRail>
        </template>
    </AFilterLayout>
</template>
