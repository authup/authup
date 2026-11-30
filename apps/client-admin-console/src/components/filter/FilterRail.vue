<script lang="ts">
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
        class="rounded-lg border border-border bg-bg-elevated"
    >
        <div class="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
            <h2 class="m-0 text-sm font-semibold">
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
        <div class="flex flex-col gap-4 p-4">
            <slot />
        </div>
    </aside>
</template>
