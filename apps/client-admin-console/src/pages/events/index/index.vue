<script lang="ts">
import type { Event as EventEntity } from '@authup/core-kit';
import { AEventsView } from '@authup/client-web-components';
import { defineComponent } from 'vue';

export default defineComponent({
    components: { AEventsView },
    emits: ['failed'],
    setup(_props, { emit }) {
        return {
            handleFailed: (e: Error) => emit('failed', e),
            recordTo: (row: EventEntity) => `/events/${row.id}`,
        };
    },
});
</script>
<template>
    <AEventsView
        :record-to="recordTo"
        realm-scoped
        @failed="handleFailed"
    />
</template>
