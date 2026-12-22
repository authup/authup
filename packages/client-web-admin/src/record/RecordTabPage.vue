<script lang="ts">
import type { PropType } from 'vue';
import { computed, defineComponent, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { injectAdminContext } from '../context/index.ts';
import { useRecordViewRoute, useVisibleViews } from './composable.ts';
import type { RecordViewTab } from './types.ts';
import RecordViewNav from './RecordViewNav.vue';
import PageOutlet from '../route/PageOutlet.ts';

/**
 * The frame of one record tab: its view switch and the route of the open
 * view. The bare tab route opens the first view the actor may see; a tab the
 * actor sees nothing of lands on the record's Overview.
 */
export default defineComponent({
    components: { PageOutlet, RecordViewNav },
    inheritAttrs: false,
    props: {
        section: {
            type: String,
            required: true,
        },
        tab: {
            type: String as PropType<RecordViewTab>,
            required: true,
        },
        entity: {
            type: Object as PropType<{ id: string }>,
            required: true,
        },
    },
    setup(props) {
        const context = injectAdminContext();
        const route = useRoute();
        const router = useRouter();
        const { views: visible, settled } = useVisibleViews(props.section);
        const current = useRecordViewRoute(props.section);

        const views = computed(() => visible.value.filter((view) => view.tab === props.tab));

        watch([settled, views, current], ([done, list, open]) => {
            if (!done || open) {
                return;
            }

            const url = list.length > 0 ?
                context.buildRecordURL(props.section, props.entity.id, props.tab, list[0].key) :
                context.buildRecordURL(props.section, props.entity.id);

            if (url) {
                router.replace(list.length > 0 ? { path: url, query: route.query } : url);
            }
        }, { immediate: true });
    },
});
</script>
<template>
    <div>
        <RecordViewNav
            :section="section"
            :tab="tab"
            :entity-id="entity.id"
        />
        <!-- Sibling view routes share one component, so the outlet remounts
             it per path. The outlet itself belongs to one tab route, while
             every tab reuses this frame, so it is keyed by the tab. -->
        <PageOutlet
            :key="tab"
            keyed
            :entity="entity"
            v-bind="$attrs"
        />
    </div>
</template>
