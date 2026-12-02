<script lang="ts">
import { injectHTTPClient, useEntityNameTranslator, useTranslation } from '@authup/client-web-kit';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    onMounted,
    ref,
} from 'vue';
import type { RecordViewSummary } from '@authup/client-web-components';
import { VCStatCard } from '@vuecs/elements';
import { VCLink } from '@vuecs/link';
import { VCTimeago } from '@vuecs/timeago';
import type { RecordView } from '../../config/layout/types.ts';

export default defineComponent({
    components: { VCStatCard, VCTimeago },
    props: {
        view: {
            type: Object as PropType<RecordView>,
            required: true,
        },
        /** The record's own url, without the tab. */
        base: {
            type: String,
            required: true,
        },
        entityId: {
            type: String,
            required: true,
        },
    },
    setup(props) {
        const client = injectHTTPClient();
        const translateEntityName = useEntityNameTranslator();
        const title = useTranslation(props.view.summaryLabel ?? props.view.label);

        const summary = ref<RecordViewSummary>({ total: 0, items: [] });
        // The total is shown once read: a 0 before the load would be a claim.
        const loaded = ref(false);

        // Best-effort: a failed read leaves the panel empty and says nothing.
        onMounted(async () => {
            try {
                if (props.view.summary) {
                    summary.value = await props.view.summary(client, props.entityId, { translateEntityName });
                    loaded.value = true;
                }
            } catch {
                // the panel stays empty
            }
        });

        const url = computed(() => `${props.base}/${props.view.tab}/${encodeURIComponent(props.view.key)}`);

        return {
            title,
            summary,
            loaded,
            url,
            VCLink,
        };
    },
});
</script>
<template>
    <section
        :data-record-summary="view.key"
        class="min-w-0"
    >
        <!-- Upstream: tada5hi/vuecs#1837 (slot props read with optional chaining until they are typed as passed) -->
        <VCStatCard
            :as="url ? VCLink : 'div'"
            :to="url"
            class="h-full"
            data-summary-all
            :label="title"
            :value="loaded ? summary.total : undefined"
            :subtitle="summary.latest ? summary.latest.label : (summary.items.map((item) => item.label).join(', ') || undefined)"
        >
            <template #value="slotProps">
                <span data-count-total>{{ slotProps?.value ?? slotProps?.placeholder }}</span>
            </template>
            <template #subtitle="slotProps">
                <span
                    v-if="slotProps?.subtitle"
                    data-count-subtitle
                >{{ slotProps.subtitle }}</span>
            </template>
            <template #timestamp>
                <VCTimeago
                    v-if="summary.latest?.at"
                    :datetime="summary.latest.at"
                    data-count-timestamp
                />
            </template>
        </VCStatCard>
    </section>
</template>
