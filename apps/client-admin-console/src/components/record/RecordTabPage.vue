<script lang="ts">
import type { PropType } from 'vue';
import { computed, defineComponent, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useRecordViewRoute, useVisibleViews } from '../../composables/record-views.ts';
import type { LayoutSection } from '../../config/layout/sections.ts';
import type { RecordViewTab } from '../../config/layout/types.ts';
import RecordViewNav from './RecordViewNav.vue';

/**
 * The frame of one record tab: its view switch and the route of the open
 * view. The bare tab route opens the first view the actor may see; a tab the
 * actor sees nothing of lands on the record's Overview.
 */
export default defineComponent({
    components: { RecordViewNav },
    inheritAttrs: false,
    props: {
        section: {
            type: String as PropType<LayoutSection>,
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
        const route = useRoute();
        const router = useRouter();
        const { views: visible, settled } = useVisibleViews(props.section);
        const current = useRecordViewRoute(props.section);

        const views = computed(() => visible.value.filter((view) => view.tab === props.tab));

        watch([settled, views, current], ([done, list, open]) => {
            if (!done || open) {
                return;
            }

            const base = `/${props.section}/${props.entity.id}`;

            if (list.length === 0) {
                router.replace(base);

                return;
            }

            router.replace({ path: `${base}/${props.tab}/${list[0].key}`, query: route.query });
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
        <!-- Keyed by path: sibling view routes share one component, which
             would otherwise be reused with the first view it set up. -->
        <RouterView
            :key="$route.path"
            :entity="entity"
            v-bind="$attrs"
        />
    </div>
</template>
