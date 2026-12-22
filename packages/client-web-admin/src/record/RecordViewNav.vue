<script lang="ts">
import { VCButton } from '@vuecs/button';
import { VCLink } from '@vuecs/link';
import { computed, defineComponent } from 'vue';
import { injectAdmin } from '../admin/inject.ts';
import { useAdminLabel } from '../composables/label.ts';
import { useRecordViewRoute, useVisibleViews } from './composable.ts';

/** The view switch of one record tab: a link per view the actor may see, none for a single view. */
export default defineComponent({
    components: { VCButton },
    props: {
        section: {
            type: String,
            required: true,
        },
        tab: {
            type: String,
            required: true,
        },
        entityId: {
            type: String,
            required: true,
        },
    },
    setup(props) {
        const admin = injectAdmin();
        const { views: visible } = useVisibleViews(props.section);
        const current = useRecordViewRoute(props.section);

        const labels = new Map((admin.findSection(props.section)?.views ?? [])
            .map((view) => [view.key, useAdminLabel(view.label)]));

        const items = computed(() => visible.value
            .filter((view) => view.tab === props.tab)
            .map((view) => ({
                key: view.key,
                label: labels.get(view.key)!.value,
                to: admin.buildRecordURL(props.section, props.entityId, props.tab, view.key),
                active: view.key === current.value?.key,
            })));

        return {
            items,
            VCLink,
        };
    },
});
</script>
<template>
    <nav
        v-if="items.length > 1"
        class="flex flex-wrap gap-2 mb-3"
        data-record-views
    >
        <VCButton
            v-for="item in items"
            :key="item.key"
            :as="VCLink"
            :to="item.to"
            size="sm"
            :color="item.active ? 'primary' : 'neutral'"
            :variant="item.active ? 'soft' : 'outline'"
            :aria-current="item.active ? 'page' : undefined"
        >
            {{ item.label }}
        </VCButton>
    </nav>
</template>
