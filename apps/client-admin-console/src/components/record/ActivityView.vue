<script lang="ts">
import type { Event as EventEntity } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import type { EventDataViewField } from '@authup/client-web-components';
import { AEventDataView } from '@authup/client-web-components';
import { defineFilters } from '@rapiq/core';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { buildActivityFilters } from '../../config/layout/activity.ts';
import type { ActivityDirection } from '../../config/layout/types.ts';

// The ref filter narrows the actions only: in changes mode a stray ?ref is no filter.
const FIELDS : Record<ActivityDirection, EventDataViewField[]> = {
    changes: ['date', 'event', 'actor', 'performer'],
    actions: ['date', 'event', 'ref'],
};

export default defineComponent({
    components: { AEventDataView },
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
        const filter = computed(() => defineFilters(buildActivityFilters(props.direction, props.entityType, props.entity.id)));

        return {
            fields: FIELDS[props.direction],
            filter,
            handleFailed: (e: Error) => emit('failed', e),
            recordTo: (row: EventEntity) => `/events/${row.id}`,
        };
    },
});
</script>
<template>
    <AEventDataView
        :filter="filter"
        :fields="fields"
        :realm-scoped="false"
        :record-to="recordTo"
        @failed="handleFailed"
    />
</template>
