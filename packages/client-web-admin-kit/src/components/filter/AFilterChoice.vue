<script lang="ts">
// Upstream: tada5hi/vuecs#1801 (local copy until @vuecs/filters ships it)
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { useTranslationsForNamespace } from '@authup/client-web-kit';
import type { FormOption } from '@vuecs/forms';
import { VCFormRadio, VCFormRadioGroup } from '@vuecs/forms';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { FILTER_ANY_VALUE } from './constants.ts';

/** A segmented "any / a / b" switch for a filter with few values. */
export default defineComponent({
    components: { VCFormRadio, VCFormRadioGroup },
    props: {
        modelValue: {
            type: String,
            default: '',
        },
        options: {
            type: Array as PropType<FormOption[]>,
            required: true,
        },
        label: {
            type: String,
            required: true,
        },
    },
    emits: ['update:modelValue'],
    setup(props, { emit }) {
        const translations = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [{ key: TranslatorTranslationAppKey.FILTER_ANY }],
        );

        const entries = computed(() => [
            { value: FILTER_ANY_VALUE, label: translations.filterAny },
            ...props.options.map((option) => ({ value: String(option.value), label: option.label })),
        ]);

        const select = (next: unknown) => {
            emit('update:modelValue', next === FILTER_ANY_VALUE ? '' : String(next));
        };

        return {
            entries,
            current: computed(() => props.modelValue || FILTER_ANY_VALUE),
            select,
        };
    },
});
</script>
<template>
    <VCFormRadioGroup
        segmented
        :theme-variant="{ size: 'sm' }"
        :model-value="current"
        :aria-label="label"
        @update:model-value="select"
    >
        <VCFormRadio
            v-for="entry in entries"
            :key="entry.value"
            :value="entry.value"
            :label-content="entry.label"
        />
    </VCFormRadioGroup>
</template>
