<script lang="ts">
import { useTranslations } from '@authup/client-web-kit';
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import { defineComponent, onBeforeUnmount } from 'vue';
import type { EntityCollectionPresentation } from '../../composables/entity-collection-view/index.ts';
import { injectEntityCollectionViewContext } from './context.ts';

const ICONS : Record<EntityCollectionPresentation, string> = {
    table: 'fa6-solid:list',
    grid: 'fa6-solid:table-cells-large',
};

/**
 * Switches how the enclosing {@link AEntityCollectionView} draws its page.
 * Placed anywhere inside the view (e.g. its `header` slot), it replaces the
 * switch the view draws itself; outside a view it renders nothing.
 */
export default defineComponent({
    components: {
        VCButton,
        VCIcon,
    },
    props: {
        /** The view's own switch: it does not count as placed. */
        fallback: {
            type: Boolean,
            default: false,
        },
    },
    setup(props) {
        const context = injectEntityCollectionViewContext();

        if (context && !props.fallback) {
            context.switches.value += 1;

            onBeforeUnmount(() => {
                context.switches.value -= 1;
            });
        }

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PRESENTATION },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PRESENTATION_GRID },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PRESENTATION_TABLE },
        ]);

        const label = (presentation: EntityCollectionPresentation) => (presentation === 'grid' ?
            translations.presentationGrid :
            translations.presentationTable);

        const select = (presentation: EntityCollectionPresentation) => {
            if (context) {
                context.view.presentation.value = presentation;
            }
        };

        return {
            icons: ICONS,
            label,
            select,
            translations,
            view: context?.view,
        };
    },
});
</script>
<template>
    <div
        v-if="view && view.presentations.length > 1"
        class="a-entity-collection-presentation-switch"
        role="group"
        :aria-label="translations.presentation"
    >
        <VCButton
            v-for="entry in view.presentations"
            :key="entry"
            size="sm"
            color="neutral"
            :variant="entry === view.presentation.value ? 'soft' : 'ghost'"
            :aria-pressed="entry === view.presentation.value"
            :aria-label="label(entry)"
            :title="label(entry)"
            :data-presentation="entry"
            @click="select(entry)"
        >
            <template #leading>
                <VCIcon :name="icons[entry]" />
            </template>
        </VCButton>
    </div>
</template>
