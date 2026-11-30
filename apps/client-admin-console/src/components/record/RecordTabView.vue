<script lang="ts">
import { useTranslations } from '@authup/client-web-kit';
import { VCButton } from '@vuecs/button';
import type { Component, PropType } from 'vue';
import { computed, defineAsyncComponent, defineComponent } from 'vue';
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
            type: Object,
            required: true,
        },
    },
    setup(props) {
        const {
            views,
            current,
            select,
        } = useRecordView(props.section, () => props.tab);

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
            class="inline-flex mb-3"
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
