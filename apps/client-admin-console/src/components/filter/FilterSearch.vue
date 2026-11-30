<script lang="ts">
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { useTranslations } from '@authup/client-web-kit';
import type { FormOption } from '@vuecs/forms';
import { VCFormInput } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import type { PropType } from 'vue';
import {
    defineComponent,
    onBeforeUnmount,
    ref,
    watch,
} from 'vue';
import FilterSelect from './FilterSelect.vue';
import { FILTER_SEARCH_DEBOUNCE } from './constants.ts';

/**
 * The rail's search: the term, debounced before it reaches the route, and
 * which field it matches. `''` as the field means every field the page's
 * default search covers.
 */
export default defineComponent({
    components: {
        FilterSelect,
        VCFormInput,
        VCIcon,
    },
    props: {
        modelValue: {
            type: String,
            default: '',
        },
        field: {
            type: String,
            default: '',
        },
        fields: {
            type: Array as PropType<FormOption[]>,
            default: () => [],
        },
        /** What the default search covers, when "all fields" overstates it. */
        defaultFieldLabel: {
            type: String,
            default: undefined,
        },
    },
    emits: ['update:modelValue', 'update:field'],
    setup(props, { emit }) {
        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.SEARCH },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_SEARCH_IN },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_ALL_FIELDS },
        ]);

        const text = ref(props.modelValue);

        // A reset or a back navigation changes the route under the input.
        watch(() => props.modelValue, (value) => {
            if (value !== text.value) {
                text.value = value;
            }
        });

        let timer : ReturnType<typeof setTimeout> | undefined;
        const update = (value: string | null) => {
            text.value = value ?? '';
            clearTimeout(timer);
            timer = setTimeout(() => emit('update:modelValue', text.value.trim()), FILTER_SEARCH_DEBOUNCE);
        };

        onBeforeUnmount(() => clearTimeout(timer));

        return {
            text,
            translations,
            update,
        };
    },
});
</script>
<template>
    <div class="flex flex-col gap-2">
        <VCFormInput
            type="search"
            :model-value="text"
            :aria-label="translations.search"
            :placeholder="translations.search"
            group-prepend
            @update:model-value="update"
        >
            <template #groupPrepend="slotProps">
                <div :class="slotProps?.class">
                    <VCIcon name="fa6-solid:magnifying-glass" />
                </div>
            </template>
        </VCFormInput>
        <FilterSelect
            v-if="fields.length > 0"
            :model-value="field"
            :options="fields"
            :label="translations.filterSearchIn"
            :any-label="defaultFieldLabel ?? translations.filterAllFields"
            @update:model-value="$emit('update:field', $event)"
        />
    </div>
</template>
