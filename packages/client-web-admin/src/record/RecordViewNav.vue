<script lang="ts">
import { useTranslations } from '@authup/client-web-kit';
import { VCButton } from '@vuecs/button';
import { VCLink } from '@vuecs/link';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { injectAdminContext } from '../context/index.ts';
import { useRecordViewRoute, useVisibleViews } from './composable.ts';
import type { AdminRecordViewTab } from './types.ts';

/** The view switch of one record tab: a link per view the actor may see, none for a single view. */
export default defineComponent({
    components: { VCButton },
    props: {
        section: {
            type: String,
            required: true,
        },
        tab: {
            type: String as PropType<AdminRecordViewTab>,
            required: true,
        },
        entityId: {
            type: String,
            required: true,
        },
    },
    setup(props) {
        const context = injectAdminContext();
        const { views: visible } = useVisibleViews(props.section);
        const current = useRecordViewRoute(props.section);

        const labels = useTranslations(
            (context.findSection(props.section)?.views ?? [])
                .map((view) => ({ ...view.label })),
        ) as Record<string, string>;

        const items = computed(() => visible.value
            .filter((view) => view.tab === props.tab)
            .map((view) => ({
                key: view.key,
                label: labels[view.label.key],
                to: context.buildRecordURL(props.section, props.entityId, props.tab, view.key),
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
