<script lang="ts">
import type { Event as EventEntity } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import type { EventViewField } from '@authup/client-web-components';
import { AEventsView, isEventSubjectActing } from '@authup/client-web-components';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { injectAdminContext } from '../context/index.ts';

/**
 * A record's activity: the events about it and, for a record that acts (a
 * user, a client, a session), the events it performed, told apart by the
 * panel's activity filter.
 */
export default defineComponent({
    components: { AEventsView },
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
        const context = injectAdminContext();

        const fields : EventViewField[] = isEventSubjectActing(props.entityType) ?
            ['date', 'involvement', 'event', 'actor', 'performer', 'ref'] :
            ['date', 'event', 'actor', 'performer'];

        return {
            fields,
            subject: computed(() => ({ type: props.entityType, id: props.entity.id })),
            handleFailed: (e: Error) => emit('failed', e),
            // no link without a mounted events section
            recordTo: context.findSection('events') ?
                (row: EventEntity) => context.buildRecordURL('events', row.id)! :
                undefined,
        };
    },
});
</script>
<template>
    <AEventsView
        :subject="subject"
        :fields="fields"
        :record-to="recordTo"
        @failed="handleFailed"
    />
</template>
