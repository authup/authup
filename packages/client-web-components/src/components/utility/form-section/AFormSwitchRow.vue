<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
// Upstream: tada5hi/vuecs#1827 (local component until @vuecs/forms ships VCFormSection / VCFormSwitchRow)
import { VCFormSwitch } from '@vuecs/forms';
import { defineComponent, useId } from 'vue';

/**
 * One on/off setting of a form section: its name and what it does on the
 * left, the switch on the right. Spans both columns of the section.
 */
export default defineComponent({
    components: { VCFormSwitch },
    props: {
        modelValue: {
            type: Boolean,
            default: false,
        },
        label: {
            type: String,
            required: true,
        },
        hint: {
            type: String,
            default: undefined,
        },
        disabled: {
            type: Boolean,
            default: false,
        },
    },
    emits: ['update:modelValue'],
    setup() {
        // SSR-stable, so the reference survives hydration
        return { hintId: `a-form-switch-row-hint-${useId()}` };
    },
});
</script>
<template>
    <div class="a-form-section-full a-form-switch-row">
        <div>
            <span class="a-form-switch-row-label">{{ label }}</span>
            <span
                v-if="hint"
                :id="hintId"
                class="a-form-switch-row-hint"
            >{{ hint }}</span>
        </div>
        <VCFormSwitch
            :model-value="modelValue"
            :label="false"
            :disabled="disabled"
            :aria-label="label"
            :aria-describedby="hint ? hintId : undefined"
            @update:model-value="(value: boolean | null) => $emit('update:modelValue', !!value)"
        />
    </div>
</template>
