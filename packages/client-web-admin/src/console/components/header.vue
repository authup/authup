<!--
  - Copyright (c) 2021-2022.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { createColorMode, useTranslationsForNamespace } from '@authup/client-web-kit';
import { AColorModeSwitcher, ALanguageSwitcherDropdown } from '@authup/client-web-components';
import { VCIcon } from '@vuecs/icon';
import { defineComponent } from 'vue';
import { useTopNavigationItems } from '../composables/top-navigation.ts';
import { injectAdminConsoleBrand } from '../di.ts';
import LogoSVG from './svg/LogoSVG.ts';

// The session (account link, logout) lives in the sidebar's foot, so the
// header carries the same controls in both session states.
export default defineComponent({
    components: {
        AColorModeSwitcher,
        ALanguageSwitcherDropdown,
        LogoSVG,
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
        const translationsApp = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [{ key: TranslatorTranslationAppKey.OPEN_NAVIGATION }],
        );

        const topItems = useTopNavigationItems();

        // The kit's createColorMode() returns a { mode, isDark } pair backed
        // by the shared `vc-color-mode` cookie + the `.dark` class on <html>;
        // writing `isDark` (via the switcher's v-model) flips both.
        const { isDark } = createColorMode();

        return {
            brand: injectAdminConsoleBrand(),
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
                    <component
                        :is="brand.logo ?? 'LogoSVG'"
                        :width="32"
                        :height="32"
                    />
                    <div
                        v-if="brand.name"
                        class="logo-text"
                    >
                        {{ brand.name }}
                    </div>
                    <div
                        v-else
                        class="logo-text"
                    >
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
                    </ul>
                </div>
            </nav>
        </header>
    </div>
</template>
