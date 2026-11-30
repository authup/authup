<script lang="ts">
// Upstream: tada5hi/vuecs#1801 (local copy until @vuecs/filters ships it)
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { useTranslationsForNamespace } from '@authup/client-web-kit';
import { VCButton } from '@vuecs/button';
import { defineComponent } from 'vue';

export default defineComponent({
    components: { VCButton },
    props: {
        active: {
            type: Boolean,
            default: false,
        },
    },
    emits: ['reset'],
    setup() {
        const translations = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.FILTERS },
                { key: TranslatorTranslationAppKey.FILTER_RESET },
            ],
        );

        return { translations };
    },
});
</script>
<template>
    <aside
        :aria-label="translations.filters"
        class="rounded-md border border-border"
    >
        <!-- the same strip as the table's column header beside it -->
        <div class="flex items-center justify-between gap-2 border-b border-border bg-bg-muted/30 px-3 py-2.5">
            <h2 class="m-0 text-xs font-semibold uppercase tracking-wide text-fg-muted">
                {{ translations.filters }}
            </h2>
            <VCButton
                size="sm"
                variant="link"
                color="primary"
                data-action="reset"
                :disabled="!active"
                @click="$emit('reset')"
            >
                {{ translations.filterReset }}
            </VCButton>
        </div>
        <!-- one section per filter, ruled off like the table rows -->
        <div class="flex flex-col divide-y divide-border [&>*]:px-3 [&>*]:py-3">
            <slot />
        </div>
    </aside>
</template>
