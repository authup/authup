<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { useTranslationsForNamespace } from '@authup/client-web-kit';
import { VCDrawer } from '@vuecs/overlays';
import { defineComponent, watch } from 'vue';
import { useRoute } from 'vue-router';
import PageSidebar from './sidebar.vue';

export default defineComponent({
    components: {
        PageSidebar,
        VCDrawer,
    },
    props: {
        open: {
            type: Boolean,
            default: false,
        },
    },
    emits: { 'update:open': (value: boolean) => typeof value === 'boolean' },
    setup(_props, { emit }) {
        const route = useRoute();

        // a selected entry navigates; the drawer must not cover the page it opened
        watch(() => route.fullPath, () => emit('update:open', false));

        const translations = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.NAVIGATION },
                { key: TranslatorTranslationAppKey.CLOSE_NAVIGATION },
            ],
        );

        return {
            translations,
            setOpen: (value: boolean) => emit('update:open', value),
        };
    },
});
</script>
<template>
    <VCDrawer
        class="page-navigation-drawer"
        side="left"
        :open="open"
        :title="translations.navigation"
        :close-label="translations.closeNavigation"
        @update:open="setOpen"
    >
        <PageSidebar
            class="flex grow flex-col"
            :drawer="true"
        />
    </VCDrawer>
</template>
