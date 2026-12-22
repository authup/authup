<script lang="ts">
import { ARecordSummary } from '@authup/client-web-components';
import { useTranslation } from '@authup/client-web-kit';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { injectAdminContext } from '../context/index.ts';
import type { AdminRecordView } from './types.ts';

export default defineComponent({
    components: { ARecordSummary },
    props: {
        view: {
            type: Object as PropType<AdminRecordView>,
            required: true,
        },
        section: {
            type: String,
            required: true,
        },
        entityId: {
            type: String,
            required: true,
        },
    },
    setup(props) {
        const context = injectAdminContext();
        const title = useTranslation(props.view.summaryLabel ?? props.view.label);
        const url = computed(() => context.buildRecordURL(
            props.section,
            props.entityId,
            props.view.tab,
            props.view.key,
        ));

        return { title, url };
    },
});
</script>
<template>
    <section
        :data-record-summary="view.key"
        class="min-w-0"
    >
        <ARecordSummary
            v-if="view.summary"
            class="h-full"
            data-summary-all
            :label="title"
            :entity-id="entityId"
            :load="view.summary"
            :to="url"
        />
    </section>
</template>
