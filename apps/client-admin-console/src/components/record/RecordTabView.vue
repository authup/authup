<script lang="ts">
import { useTranslations } from '@authup/client-web-kit';
import { VCButton } from '@vuecs/button';
import type { Component, PropType } from 'vue';
import {
    computed,
    defineAsyncComponent,
    defineComponent,
    watch,
} from 'vue';
import { useRouter } from 'vue-router';
import { RecordViewSections } from '../../config/layout/record-views.ts';
import { useRecordView } from '../../composables/record-views.ts';
import type { LayoutSection } from '../../config/layout/sections.ts';
import type { RecordViewTab } from '../../config/layout/types.ts';

export default defineComponent({
    components: { VCButton },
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
        const {
            views,
            current,
            settled,
            select,
        } = useRecordView(props.section, () => props.tab);

        // A tab the actor may see nothing of (a bookmark, a narrowed grant)
        // lands on the record's Overview rather than a blank area.
        const router = useRouter();

        watch([settled, () => views.value.length], ([done, count]) => {
            if (done && count === 0) {
                router.replace(`/${props.section}/${props.entity.id}`);
            }
        }, { immediate: true });

        const labels = useTranslations(
            (RecordViewSections[props.section] ?? [])
                .map((view) => ({ ...view.label })),
        ) as Record<string, string>;

        const loaded = new Map<string, Component>();
        const component = computed(() => {
            const view = current.value;

            if (!view) {
                return undefined;
            }

            let cached = loaded.get(view.key);

            if (!cached) {
                cached = defineAsyncComponent(view.component);
                loaded.set(view.key, cached);
            }

            return cached;
        });

        return {
            views,
            current,
            component,
            labels,
            select,
        };
    },
});
</script>
<template>
    <div v-if="current">
        <div
            class="flex flex-wrap gap-2 mb-3"
            role="group"
            data-record-views
        >
            <VCButton
                v-for="view in views"
                :key="view.key"
                size="sm"
                :color="view.key === current.key ? 'primary' : 'neutral'"
                :variant="view.key === current.key ? 'soft' : 'outline'"
                :aria-pressed="view.key === current.key"
                @click="select(view.key)"
            >
                {{ labels[view.label.key] }}
            </VCButton>
        </div>
        <div :data-view="current.key">
            <component
                :is="component"
                :entity="entity"
                v-bind="{ ...current.props, ...$attrs }"
            />
        </div>
    </div>
</template>
