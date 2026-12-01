<script lang="ts">
import { TranslatorTranslationActionKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { injectHTTPClient, useEntityNameTranslator, useTranslation } from '@authup/client-web-kit';
import { VCLink } from '@vuecs/link';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    onMounted,
    ref,
} from 'vue';
import type { RecordView, RecordViewSummary } from '../../config/layout/types.ts';

export default defineComponent({
    components: { VCLink },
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
        <VCLink
            :to="url"
            data-summary-all
            :aria-label="`${title}: ${viewAll}`"
            class="flex h-full flex-col gap-1 rounded-lg border border-border bg-bg-elevated px-4 py-3 text-fg
                no-underline transition-colors hover:border-primary-500"
        >
            <span class="text-xs uppercase tracking-wide text-fg-muted">{{ title }}</span>
            <span
                class="text-2xl font-bold"
                data-summary-total
            >{{ loaded ? summary.total : '–' }}</span>
            <span
                v-if="summary.items.length > 0"
                class="truncate text-xs text-fg-muted"
                data-summary-items
            >{{ summary.items.map((item) => item.label).join(', ') }}</span>
        </VCLink>
    </section>
</template>
