<!--
  Copyright (c) 2026.
  Author Peter Placzek (tada5hi)
  For the full copyright and license information,
  view the LICENSE file that was distributed with this source code.
-->

<script lang="ts">
import { useTranslations } from '@authup/client-web-kit';
import {
    TranslatorTranslationClientKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { VCFormSelect } from '@vuecs/forms';
import type { FormOption } from '@vuecs/forms';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';

// the select's stand-in for "no resource": a select option cannot be empty
const RESOURCE_NONE = '-';

/**
 * The resource a policy reads: an entity type, or a resource the console
 * has no noun for (a resource server's own) when one is stored.
 */
export default defineComponent({
    components: { VCFormSelect },
    props: {
        modelValue: {
            type: String as PropType<string | null>,
            default: null,
        },
    },
    emits: ['update:modelValue'],
    setup(props, { emit }) {
        const resources = Object.values(TranslatorTranslationEntityKey) as string[];

        const translations = useTranslations([
            ...resources.map((key) => ({
                namespace: TranslatorTranslationNamespace.ENTITY,
                key,
                count: 1,
            })),
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTES_POLICY_RESOURCE_NONE },
        ]);

        const options = computed<FormOption[]>(() => {
            const output : FormOption[] = [
                { value: RESOURCE_NONE, label: translations.attributesPolicyResourceNone },
                ...resources
                    .map((key) => ({ value: key, label: translations[key] || key }))
                    .sort((a, b) => a.label.localeCompare(b.label)),
            ];

            if (props.modelValue && !resources.includes(props.modelValue)) {
                output.push({ value: props.modelValue, label: props.modelValue });
            }

            return output;
        });

        const choice = computed(() => props.modelValue || RESOURCE_NONE);

        const select = (value: unknown) => {
            emit('update:modelValue', typeof value === 'string' && value !== RESOURCE_NONE ? value : null);
        };

        return {
            choice,
            options,
            select,
        };
    },
});
</script>
<template>
    <VCFormSelect
        :model-value="choice"
        :options="options"
        @update:model-value="select"
    />
</template>
