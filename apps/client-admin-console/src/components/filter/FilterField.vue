<script lang="ts">
import { defineComponent } from 'vue';

export default defineComponent({
    props: {
        label: {
            type: String,
            required: true,
        },
    },
});
</script>
<template>
    <fieldset class="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
        <legend class="mb-1.5 p-0 text-xs font-medium text-fg-muted">
            {{ label }}
        </legend>
        <slot />
    </fieldset>
</template>
