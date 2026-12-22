<script lang="ts">
import type { Event as EventEntity } from '@authup/core-kit';
import { AEventsView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { injectAdminContext } from '../../context/index.ts';
import { useSectionURLs } from '../../composables/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: { AEventsView },
    emits: ['failed'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.EVENTS);

        return {
            handleFailed: (e: Error) => emit('failed', e),
            recordTo: (row: EventEntity) => context.buildRecordURL(AdminSectionName.EVENTS, row.id) ?? sectionUrls.overviewUrl,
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
