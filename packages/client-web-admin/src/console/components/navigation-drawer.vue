<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { createColorMode, useTranslationsForNamespace } from '@authup/client-web-kit';
import { AColorModeSwitcher, ALanguageSwitcherDropdown } from '@authup/client-web-components';
import { VCIcon } from '@vuecs/icon';
import { VCDrawer } from '@vuecs/overlays';
import { defineComponent, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useTopNavigationItems } from '../composables/top-navigation.ts';
import PageSidebar from './sidebar.vue';

export default defineComponent({
    components: {
        AColorModeSwitcher,
        ALanguageSwitcherDropdown,
        PageSidebar,
        VCDrawer,
        VCIcon,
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

        const topItems = useTopNavigationItems();
        const { isDark } = createColorMode();

        const translations = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.NAVIGATION },
                { key: TranslatorTranslationAppKey.CLOSE_NAVIGATION },
                { key: TranslatorTranslationAppKey.MENU },
                { key: TranslatorTranslationAppKey.LIGHT_MODE },
                { key: TranslatorTranslationAppKey.DARK_MODE },
            ],
        );

        return {
            isDark,
            topItems,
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
            class="flex min-h-0 grow flex-col"
            :drawer="true"
        >
            <template #top>
                <div class="navigation-drawer-section">
                    <div class="navigation-drawer-label">
                        {{ translations.menu }}
                    </div>
                    <VCNavItems
                        class="flex flex-col list-none"
                        :data="topItems"
                    />
                </div>
            </template>
            <template #bottom>
                <div class="navigation-drawer-gadgets">
                    <AColorModeSwitcher
                        v-model:dark="isDark"
                        class="navigation-drawer-gadget"
                    >
                        <span>{{ isDark ? translations.lightMode : translations.darkMode }}</span>
                    </AColorModeSwitcher>
                    <ALanguageSwitcherDropdown link-class-extra="navigation-drawer-gadget">
                        <template #default="{ name }">
                            <VCIcon name="fa6-solid:globe" />
                            <span>{{ name }}</span>
                        </template>
                    </ALanguageSwitcherDropdown>
                </div>
            </template>
        </PageSidebar>
    </VCDrawer>
</template>
