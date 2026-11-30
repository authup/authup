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

        const url = computed(() => `${props.base}/${props.view.tab}?view=${encodeURIComponent(props.view.key)}`);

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
    <section :data-record-summary="view.key">
        <header
            class="flex items-center justify-between gap-2 border-b border-border bg-bg-muted/40 px-3 py-2
                text-xs uppercase tracking-wide text-fg-muted"
        >
            <span>{{ title }}</span>
            <VCLink
                :to="url"
                data-summary-all
                class="normal-case"
            >
                {{ viewAll }}<template v-if="loaded">
                    ({{ summary.total }})
                </template>
            </VCLink>
        </header>
        <ul class="divide-y divide-border">
            <li
                v-for="item in summary.items"
                :key="item.id"
                class="truncate px-3 py-2 text-sm"
            >
                {{ item.label }}
            </li>
        </ul>
    </section>
</template>
