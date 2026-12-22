<script lang="ts">
import type { NavigationItem } from '@vuecs/navigation';
import { VCNavItems } from '@vuecs/navigation';
import type { Component, PropType } from 'vue';
import { defineComponent } from 'vue';

export default defineComponent({
    components: {
        // widened: its props name a type @vuecs/navigation does not export,
        // which the declaration of this component could not reference (TS2883)
        // Upstream: tada5hi/vuecs#1885 (NavigationThemeClasses is not exported from @vuecs/navigation)
        VCNavItems: VCNavItems as Component,
    },
    props: {
        items: {
            type: Array as PropType<NavigationItem[]>,
            required: true,
        },
    },
});
</script>
<template>
    <div class="mb-2">
        <VCNavItems
            :data="items"
            variant="pills"
        />
    </div>
</template>
