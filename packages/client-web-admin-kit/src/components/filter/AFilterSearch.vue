<script lang="ts">
// Upstream: tada5hi/vuecs#1801 (local copy until @vuecs/filters ships it)
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { useTranslations } from '@authup/client-web-kit';
import type { FormOption } from '@vuecs/forms';
import { VCFormInput } from '@vuecs/forms';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    onBeforeUnmount,
    ref,
    watch,
} from 'vue';
import AFilterSelect from './AFilterSelect.vue';
import { FILTER_SEARCH_DEBOUNCE } from './constants.ts';

/**
 * The rail's search: the term, debounced before it reaches the route, and
 * which field it matches. `''` as the field means every field the page's
 * default search covers.
 */
export default defineComponent({
    components: {
        AFilterSelect,
        VCFormInput,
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

        // The terms this input emitted whose route echo has not arrived yet.
        // Every query navigation runs the async route guard, so the echo of
        // "alice" can land while the visitor already typed "alice b": an echo
        // of its own term must never overwrite the draft. Any other value
        // (a reset, a back navigation, a link) is the route's, and wins.
        const emitted : string[] = [];

        watch(() => props.modelValue, (value) => {
            const index = emitted.indexOf(value);

            if (index !== -1) {
                emitted.splice(0, index + 1);

                return;
            }

            emitted.length = 0;

            if (value !== text.value.trim()) {
                text.value = value;
            }
        });

        // A field the page does not offer (a stale link) reads as the
        // default, which is also what the query falls back to.
        const selectedField = computed(() => {
            const offered = props.fields.some((option) => option.value === props.field);

            return offered ? props.field : '';
        });

        let timer : ReturnType<typeof setTimeout> | undefined;
        const update = (value: string | null) => {
            text.value = value ?? '';
            clearTimeout(timer);
            timer = setTimeout(() => {
                const term = text.value.trim();

                // Compared with the newest term still on its way, not only with
                // the route: clearing the input while "alice" navigates must
                // still send the clear.
                const latest = emitted.length > 0 ?
                    emitted[emitted.length - 1] :
                    props.modelValue;

                if (term === latest) {
                    return;
                }

                emitted.push(term);
                emit('update:modelValue', term);
            }, FILTER_SEARCH_DEBOUNCE);
        };

        onBeforeUnmount(() => clearTimeout(timer));

        return {
            selectedField,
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
            @update:model-value="update"
        />
        <AFilterSelect
            v-if="fields.length > 0"
            :model-value="selectedField"
            :options="fields"
            :label="translations.filterSearchIn"
            :any-label="defaultFieldLabel ?? translations.filterAllFields"
            @update:model-value="$emit('update:field', $event)"
        />
    </div>
</template>
