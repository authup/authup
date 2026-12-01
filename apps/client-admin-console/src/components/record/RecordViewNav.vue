<script lang="ts">
import { useTranslations } from '@authup/client-web-kit';
import { VCButton } from '@vuecs/button';
import { VCLink } from '@vuecs/link';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { useRecordViewRoute, useVisibleViews } from '../../composables/record-views.ts';
import { RecordViewSections } from '../../config/layout/record-views.ts';
import type { LayoutSection } from '../../config/layout/sections.ts';
import type { RecordViewTab } from '../../config/layout/types.ts';

/** The view switch of one record tab: a link per view the actor may see, none for a single view. */
export default defineComponent({
    components: { VCButton },
    props: {
        section: {
            type: String as PropType<LayoutSection>,
            required: true,
        },
        tab: {
            type: String as PropType<RecordViewTab>,
            required: true,
        },
        entityId: {
            type: String,
            required: true,
        },
    },
    setup(props) {
        const { views: visible } = useVisibleViews(props.section);
        const current = useRecordViewRoute(props.section);

        const labels = useTranslations(
            (RecordViewSections[props.section] ?? [])
                .map((view) => ({ ...view.label })),
        ) as Record<string, string>;

        const items = computed(() => visible.value
            .filter((view) => view.tab === props.tab)
            .map((view) => ({
                key: view.key,
                label: labels[view.label.key],
                to: `/${props.section}/${props.entityId}/${props.tab}/${view.key}`,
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
