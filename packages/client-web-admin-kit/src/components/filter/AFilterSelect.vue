<script lang="ts">
// Upstream: tada5hi/vuecs#1801 (local copy until @vuecs/filters ships it)
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { useTranslationsForNamespace } from '@authup/client-web-kit';
import type { FormOption } from '@vuecs/forms';
import { VCFormSelect } from '@vuecs/forms';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { FILTER_ANY_VALUE } from './constants.ts';

/**
 * A select whose empty value means "no filter". The select refuses an
 * option valued `''`, so "any" travels as a sentinel inside the control
 * and as `''` outside it.
 */
export default defineComponent({
    components: { VCFormSelect },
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
        anyLabel: {
            type: String,
            default: undefined,
        },
        withAny: {
            type: Boolean,
            default: true,
        },
    },
    emits: ['update:modelValue'],
    setup(props, { emit }) {
        const translations = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [{ key: TranslatorTranslationAppKey.FILTER_ANY }],
        );

        const items = computed<FormOption[]>(() => (props.withAny ?
            [{ value: FILTER_ANY_VALUE, label: props.anyLabel ?? translations.filterAny }, ...props.options] :
            props.options));

        const value = computed<string>({
            get: () => props.modelValue || (props.withAny ? FILTER_ANY_VALUE : ''),
            set: (next) => emit('update:modelValue', next === FILTER_ANY_VALUE ? '' : next),
        });

        return { items, value };
    },
});
</script>
<template>
    <VCFormSelect
        v-model="value"
        :options="items"
        :aria-label="label"
    />
</template>
