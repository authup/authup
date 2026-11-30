<script lang="ts">
// Upstream: tada5hi/vuecs#1801 (local copy until @vuecs/filters ships it)
import { defineComponent } from 'vue';

export default defineComponent({});
</script>
<template>
    <!-- `min-w-0`: a flex item defaults to `min-width: auto`, so the table
         would push the rail off the row instead of scrolling. -->
    <div class="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div class="order-2 min-w-0 grow lg:order-1">
            <slot />
        </div>
        <div class="order-1 w-full shrink-0 lg:order-2 lg:w-72">
            <slot name="filters" />
        </div>
    </div>
</template>
