<script lang="ts">
import { computed, defineComponent } from 'vue';
import { useVisibleViews } from './composable.ts';
import RecordSummary from './RecordSummary.vue';

export default defineComponent({
    components: { RecordSummary },
    props: {
        section: {
            type: String,
            required: true,
        },
        entityId: {
            type: String,
            required: true,
        },
    },
    setup(props) {
        // Resolves permissions through inject(): synchronously, before any await.
        const { views: visible } = useVisibleViews(props.section);
        const summaryViews = computed(() => visible.value.filter((view) => view.summary));

        return { summaryViews };
    },
});
</script>
<template>
    <div
        class="grid grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] gap-4"
        data-record-summaries
    >
        <RecordSummary
            v-for="view in summaryViews"
            :key="view.key"
            :view="view"
            :section="section"
            :entity-id="entityId"
        />
    </div>
</template>
