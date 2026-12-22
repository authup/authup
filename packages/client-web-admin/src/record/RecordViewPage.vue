<script lang="ts">
import type { PropType } from 'vue';
import {
    computed,
    defineAsyncComponent,
    defineComponent,
    ref,
    watch,
} from 'vue';
import { useRouter } from 'vue-router';
import { injectAdminContext } from '../context/index.ts';
import { useVisibleViews } from './composable.ts';

/**
 * One record view, opened by its own route. It mounts once every permission
 * check has settled and the actor may see it, and stays mounted while the
 * checks are re-evaluated; a view the actor turns out not to see hands over
 * to its tab, which opens the first visible one.
 */
export default defineComponent({
    inheritAttrs: false,
    props: {
        section: {
            type: String,
            required: true,
        },
        view: {
            type: String,
            required: true,
        },
        entity: {
            type: Object as PropType<{ id: string }>,
            required: true,
        },
    },
    setup(props) {
        const context = injectAdminContext();
        const router = useRouter();
        const { views: visible, settled } = useVisibleViews(props.section);

        const definition = context.findSection(props.section)?.views
            ?.find((view) => view.key === props.view);

        const component = definition ? defineAsyncComponent(definition.component) : undefined;
        const ready = ref(false);

        watch([settled, visible], ([done, list]) => {
            if (!done || !definition) {
                return;
            }

            const isVisible = list.some((view) => view.key === definition.key);

            if (isVisible) {
                ready.value = true;

                return;
            }

            const url = context.buildRecordURL(props.section, props.entity.id, definition.tab);

            if (url) {
                router.replace(url);
            }
        }, { immediate: true });

        // A props function maps the record onto the component's own props (ids).
        const bindings = computed(() => {
            const extra = definition?.props;

            return typeof extra === 'function' ?
                extra(props.entity) :
                { entity: props.entity, ...extra };
        });

        return {
            bindings,
            definition,
            component,
            ready,
        };
    },
});
</script>
<template>
    <div
        v-if="ready && definition"
        :data-view="definition.key"
    >
        <component
            :is="component"
            v-bind="{ ...bindings, ...$attrs }"
        />
    </div>
</template>
