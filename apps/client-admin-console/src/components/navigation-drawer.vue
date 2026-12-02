<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import {
    StoreAuthStatus,
    createColorMode,
    injectStore,
    useTranslationsForNamespace,
} from '@authup/client-web-kit';
import { AColorModeSwitcher, ALanguageSwitcherDropdown } from '@authup/client-web-components';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { VCDrawer } from '@vuecs/overlays';
import { storeToRefs } from 'pinia';
import { computed, defineComponent, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useAccountConsoleURL } from '../composables/account-console.ts';
import { useTopNavigationItems } from '../composables/top-navigation.ts';
import PageSidebar from './sidebar.vue';

export default defineComponent({
    components: {
        AColorModeSwitcher,
        ALanguageSwitcherDropdown,
        PageSidebar,
        VCDrawer,
        VCIcon,
        VCLink,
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

        const store = injectStore();
        const { status, user } = storeToRefs(store);
        const authenticated = computed(() => status.value === StoreAuthStatus.AUTHENTICATED);
        const userName = computed(() => (user.value ? user.value.displayName || user.value.name : ''));

        const topItems = useTopNavigationItems();
        const accountUrl = useAccountConsoleURL();
        const { isDark } = createColorMode();

        const translations = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.NAVIGATION },
                { key: TranslatorTranslationAppKey.CLOSE_NAVIGATION },
                { key: TranslatorTranslationAppKey.MENU },
                { key: TranslatorTranslationAppKey.LIGHT_MODE },
                { key: TranslatorTranslationAppKey.DARK_MODE },
                { key: TranslatorTranslationAppKey.MANAGE_ACCOUNT },
                { key: TranslatorTranslationAppKey.SETTINGS },
                { key: TranslatorTranslationAppKey.LOGOUT },
            ],
        );

        return {
            accountUrl,
            authenticated,
            isDark,
            topItems,
            translations,
            user,
            userName,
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
        <div class="navigation-drawer-section">
            <div class="navigation-drawer-label">
                {{ translations.menu }}
            </div>
            <VCNavItems
                class="flex flex-col list-none"
                :data="topItems"
            />
        </div>
        <PageSidebar
            class="flex grow flex-col"
            :drawer="true"
        />

        <template #footer>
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
            <div
                v-if="authenticated && user"
                class="navigation-drawer-account"
            >
                <a
                    :href="accountUrl"
                    class="navigation-drawer-user"
                    :title="translations.manageAccount"
                >
                    <VCIcon
                        name="fa6-solid:circle-user"
                        class="user-glyph"
                    />
                    <span class="navigation-drawer-user-name">{{ userName }}</span>
                </a>
                <a
                    :href="accountUrl"
                    class="navigation-drawer-action"
                    :aria-label="translations.settings"
                >
                    <VCIcon name="fa6-solid:gear" />
                </a>
                <VCLink
                    to="/logout"
                    class="navigation-drawer-action"
                    :aria-label="translations.logout"
                >
                    <VCIcon name="fa6-solid:power-off" />
                </VCLink>
            </div>
        </template>
    </VCDrawer>
</template>
