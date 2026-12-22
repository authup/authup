<script lang="ts">
import { ATrustAnchorForm } from '@authup/client-web-components';
import type { TrustAnchor } from '@authup/core-kit';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';

export default defineComponent({
    components: { ATrustAnchorForm },
    props: {
        entity: {
            type: Object as PropType<TrustAnchor>,
            required: true,
        },
    },
    emits: {
        updated: (_entity: TrustAnchor) => true,
        failed: (_error: Error) => true,
    },
});
</script>
<template>
    <ATrustAnchorForm
        :entity="entity"
        @updated="$emit('updated', $event)"
        @failed="$emit('failed', $event)"
    />
</template>
