<script lang="ts">
// Upstream: tada5hi/vuecs#1801 (local copy until @vuecs/filters ships it)
import { defineComponent, useId } from 'vue';

export default defineComponent({
    props: {
        label: {
            type: String,
            required: true,
        },
    },
    setup() {
        return { labelId: useId() };
    },
});
</script>
<template>
    <!-- A group, not a fieldset: a fieldset's own border and padding would
         override the rail's section rule. -->
    <div
        role="group"
        :aria-labelledby="labelId"
        class="flex min-w-0 flex-col gap-1.5"
    >
        <span
            :id="labelId"
            class="text-xs font-medium text-fg-muted"
        >
            {{ label }}
        </span>
        <slot />
    </div>
</template>
