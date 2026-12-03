<!--
  - Upstream: tada5hi/vuecs#1846 (local control until VCFilterChoice ships `multiple`)
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { FormOption } from '@vuecs/forms';
import { VCFormCheckbox, VCFormCheckboxGroup } from '@vuecs/forms';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { readFilterValues, writeFilterValues } from '../../composables/filter-condition/index.ts';

/**
 * A filter of several values at once: one checkbox per option, the selection
 * written as a comma list (`identity,entity`), none as `''`. A route value it
 * cannot show as a plain list (`!entity`) shows nothing selected; a change
 * replaces it.
 */
export default defineComponent({
    components: { VCFormCheckbox, VCFormCheckboxGroup },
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
        const selected = computed<string[]>({
            get: () => readFilterValues(props.modelValue),
            set: (values) => {
                // keep the options' order, so one selection is one URL
                const order = props.options.map((option) => String(option.value));
                const next = order.filter((value) => values.includes(value));

                emit('update:modelValue', writeFilterValues(next));
            },
        });

        return { selected };
    },
});
</script>
<template>
    <VCFormCheckboxGroup
        v-model="selected"
        :aria-label="label"
        data-filter-choices
    >
        <VCFormCheckbox
            v-for="option in options"
            :key="String(option.value)"
            :value="String(option.value)"
            label
            :label-content="option.label"
        />
    </VCFormCheckboxGroup>
</template>
