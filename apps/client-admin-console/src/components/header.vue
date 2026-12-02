<!--
  - Copyright (c) 2021-2022.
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
import { useComponentTheme } from '@vuecs/core';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { navigationThemeDefaults } from '@vuecs/navigation';
import {
    VCDropdownMenu,
    VCDropdownMenuContent,
    VCDropdownMenuItem,
    VCDropdownMenuLabel,
    VCDropdownMenuSeparator,
    VCDropdownMenuTrigger,
} from '@vuecs/overlays';
import { storeToRefs } from 'pinia';
import { computed, defineComponent } from 'vue';
import { useAccountConsoleURL } from '../composables/account-console.ts';
import { useTopNavigationItems } from '../composables/top-navigation.ts';
import LogoSVG from './svg/LogoSVG.ts';

export default defineComponent({
    components: {
        AColorModeSwitcher,
        ALanguageSwitcherDropdown,
        LogoSVG,
        VCDropdownMenu,
        VCDropdownMenuContent,
        VCDropdownMenuItem,
        VCDropdownMenuLabel,
        VCDropdownMenuSeparator,
        VCDropdownMenuTrigger,
        VCIcon,
    },
    props: {
        navigationOpen: {
            type: Boolean,
            default: false,
        },
    },
    emits: ['openNavigation'],
    setup() {
        const store = injectStore();
        const {
            status,
            user,
            realmName,
        } = storeToRefs(store);

        const authenticated = computed(() => status.value === StoreAuthStatus.AUTHENTICATED);
        const userName = computed(() => (user.value ? user.value.displayName || user.value.name : ''));

        const translationsApp = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.OPEN_NAVIGATION },
                { key: TranslatorTranslationAppKey.MANAGE_ACCOUNT },
                { key: TranslatorTranslationAppKey.ACCOUNT_MENU },
                { key: TranslatorTranslationAppKey.LOGOUT },
            ],
        );

        // The user menu trigger takes the classes a top navigation link
        // resolves to, so it looks and behaves like one.
        const navigationTheme = useComponentTheme('navigation', {}, navigationThemeDefaults);
        const navigationLinkClass = computed(() => navigationTheme.value.link);

        // The account self-service surface is served by server-core on the
        // IdP origin (plan 080). The helper attaches this app's origin as
        // `ref` so the account console can link back here.
        const accountUrl = useAccountConsoleURL();

        const topItems = useTopNavigationItems();

        // The kit's createColorMode() returns a { mode, isDark } pair backed
        // by the shared `vc-color-mode` cookie + the `.dark` class on <html>;
        // writing `isDark` (via the switcher's v-model) flips both.
        const { isDark } = createColorMode();

        return {
            authenticated,
            user,
            userName,
            realmName,
            navigationLinkClass,
            logoutLink: VCLink,
            accountUrl,
            topItems,
            isDark,
            translationsApp,
        };
    },
});
</script>
<template>
    <div>
        <header class="page-header fixed-top">
            <div class="header-title">
                <button
                    type="button"
                    class="navigation-trigger"
                    aria-haspopup="dialog"
                    :aria-expanded="navigationOpen"
                    :aria-label="translationsApp.openNavigation"
                    @click="$emit('openNavigation')"
                >
                    <VCIcon name="fa6-solid:bars" />
                </button>
                <div class="logo">
                    <LogoSVG
                        :width="32"
                        :height="32"
                    />
                    <div class="logo-text">
                        <span>A</span>u<span>t</span>h<span>u</span>p
                    </div>
                </div>
            </div>

            <!--
                Inlined from the retired Bootstrap-compat `.navbar*` layer:
                `navbar-expand-md` → md:flex-nowrap md:justify-start;
                `navbar-collapse` → grow basis-full items-center, hidden on
                small screens (the navigation drawer carries the top items and
                the gadgets there), md:flex! to show at md+ (the `!`
                beats theme-tailwind's flex-col on the VCNavItems root, same
                reason `md:flex-row!` is needed below). `navbar-content`,
                `vc-nav-items`, `navbar-gadgets` stay — they're app selectors.
            -->
            <nav class="page-navbar md:flex-nowrap md:justify-start">
                <div
                    id="page-navbar"
                    class="navbar-content hidden grow basis-full items-center md:flex!"
                >
                    <VCNavItems
                        class="flex flex-col list-none md:flex-row!"
                        :data="topItems"
                    />

                    <ul class="flex flex-col list-none md:flex-row! vc-nav-items navbar-gadgets">
                        <li class="vc-nav-item">
                            <AColorModeSwitcher
                                v-model:dark="isDark"
                                class="vc-nav-link"
                            />
                        </li>
                        <li class="vc-nav-item">
                            <ALanguageSwitcherDropdown link-class-extra="vc-nav-link" />
                        </li>
                        <template v-if="authenticated && user">
                            <li
                                class="navbar-divider"
                                aria-hidden="true"
                            />
                            <li class="vc-nav-item">
                                <VCDropdownMenu>
                                    <VCDropdownMenuTrigger
                                        :class="navigationLinkClass"
                                        :aria-label="`${userName}: ${translationsApp.accountMenu}`"
                                        :title="userName"
                                    >
                                        <VCIcon name="fa6-solid:ellipsis-vertical" />
                                    </VCDropdownMenuTrigger>
                                    <VCDropdownMenuContent
                                        align="end"
                                        class="user-menu"
                                    >
                                        <VCDropdownMenuLabel class="user-menu-header">
                                            <VCIcon
                                                name="fa6-solid:circle-user"
                                                class="user-glyph"
                                            />
                                            <span class="user-menu-identity">
                                                <span class="user-menu-name">{{ userName }}</span>
                                                <span
                                                    v-if="realmName"
                                                    class="user-menu-realm"
                                                >{{ realmName }}</span>
                                            </span>
                                        </VCDropdownMenuLabel>
                                        <VCDropdownMenuItem
                                            as="a"
                                            :href="accountUrl"
                                        >
                                            <VCIcon name="fa6-solid:gear" />
                                            <span>{{ translationsApp.manageAccount }}</span>
                                        </VCDropdownMenuItem>
                                        <VCDropdownMenuSeparator />
                                        <VCDropdownMenuItem
                                            :as="logoutLink"
                                            to="/logout"
                                        >
                                            <VCIcon name="fa6-solid:power-off" />
                                            <span>{{ translationsApp.logout }}</span>
                                        </VCDropdownMenuItem>
                                    </VCDropdownMenuContent>
                                </VCDropdownMenu>
                            </li>
                        </template>
                    </ul>
                </div>
            </nav>
        </header>
    </div>
</template>
