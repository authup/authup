<script lang="ts">
import { ARecordSummary } from '@authup/client-web-components';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { injectAdmin } from '../admin/inject.ts';
import { useAdminLabel } from '../composables/label.ts';
import type { RecordView } from './types.ts';

export default defineComponent({
    components: { ARecordSummary },
    props: {
        view: {
            type: Object as PropType<RecordView>,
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
        const admin = injectAdmin();
        const title = useAdminLabel(props.view.summaryLabel ?? props.view.label);
        const url = computed(() => admin.buildRecordURL(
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
