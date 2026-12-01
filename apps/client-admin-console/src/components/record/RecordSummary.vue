<script lang="ts">
import { TranslatorTranslationActionKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { injectHTTPClient, useEntityNameTranslator, useTranslation } from '@authup/client-web-kit';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    onMounted,
    ref,
} from 'vue';
import type { RecordView, RecordViewSummary } from '../../config/layout/types.ts';
import CountCard from './CountCard.vue';

export default defineComponent({
    components: { CountCard },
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
        const viewAll = useTranslation({
            namespace: TranslatorTranslationNamespace.ACTION,
            key: TranslatorTranslationActionKey.VIEW_ALL,
        });

        const summary = ref<RecordViewSummary>({ total: 0, items: [] });
        // The total is shown once read: a "(0)" before the load would be a claim.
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
            viewAll,
            summary,
            loaded,
            url,
        };
    },
});
</script>
<template>
    <section
        :data-record-summary="view.key"
        class="min-w-0"
    >
        <CountCard
            :to="url"
            data-summary-all
            :label="title"
            :aria-label="`${title}: ${viewAll}`"
            :total="loaded ? summary.total : undefined"
            :subtitle="summary.latest ? summary.latest.label : (summary.items.map((item) => item.label).join(', ') || undefined)"
            :timestamp="summary.latest?.at"
        />
    </section>
</template>
