<script lang="ts">
import { AEventDetails } from '@authup/client-web-components';
import type { EventReferenceNames } from '@authup/client-web-components';
import type { Event as EventEntity } from '@authup/core-kit';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';

export default defineComponent({
    components: { AEventDetails },
    props: {
        entity: {
            type: Object as PropType<EventEntity>,
            required: true,
        },
        names: {
            type: Object as PropType<EventReferenceNames>,
            required: true,
        },
    },
});
</script>
<template>
    <AEventDetails
        :entity="entity"
        :names="names"
    />
</template>
