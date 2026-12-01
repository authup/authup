<script lang="ts">
import type { Event as EventEntity } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import type { EventDataViewField } from '@authup/client-web-components';
import { AEventDataView } from '@authup/client-web-components';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { isActingEntityType } from '../../config/layout/activity.ts';

/**
 * A record's activity: the events about it and, for a user or a client, the
 * events it performed, told apart by the panel's activity filter.
 */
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
    },
    emits: ['failed'],
    setup(props, { emit }) {
        const fields : EventDataViewField[] = isActingEntityType(props.entityType) ?
            ['date', 'involvement', 'event', 'actor', 'performer', 'ref'] :
            ['date', 'event', 'actor', 'performer'];

        return {
            fields,
            subject: computed(() => ({ type: props.entityType, id: props.entity.id })),
            handleFailed: (e: Error) => emit('failed', e),
            recordTo: (row: EventEntity) => `/events/${row.id}`,
        };
    },
});
</script>
<template>
    <AEventDataView
        :subject="subject"
        :fields="fields"
        :record-to="recordTo"
        @failed="handleFailed"
    />
</template>
