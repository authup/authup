<!--
  - Copyright (c) 2021-2022.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">

import { buildURL } from '@authup/kit';
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { ITranslateT, useTranslate } from '@ilingo/vue';
import {
    StoreAuthStatus,
    injectHTTPClient,
    injectStore,
    injectTranslatorLocale,
    useTranslationsForNamespace,
} from '@authup/client-web-kit';
import { ARealmSwitcher } from '@authup/client-web-components';
import { VCIcon } from '@vuecs/icon';
import { storeToRefs } from 'pinia';
import { computed, defineComponent } from 'vue';
import { Navigation } from '../config/layout/index.ts';
import { LayoutSection, buildSectionURLs } from '../config/layout/sections.ts';
import PageSessionRow from './session-row.vue';

export default defineComponent({
    components: {
        ARealmSwitcher,
        ITranslateT,
        PageSessionRow,
        VCIcon,
    },
    props: {
        // rendered inside the navigation drawer instead of in flow
        drawer: {
            type: Boolean,
            default: false,
        },
    },
    setup() {
        const store = injectStore();
        const {
            status,
            accessTokenExpireDate: tokenExpireDate,
        } = storeToRefs(store);

        const authenticated = computed(() => status.value === StoreAuthStatus.AUTHENTICATED);

        const tokenExpiresIn = computed(() => {
            if (!tokenExpireDate.value) {
                return 0;
            }

            return tokenExpireDate.value.getTime() - Date.now();
        });

        const api = injectHTTPClient();
        const docsUrl = computed(() => buildURL(api.getBaseURL(), 'docs/').href);

        const translate = useTranslate();
        const locale = injectTranslatorLocale();

        // The sidebar resolver filters items against the live session via
        // an `await`ed permission check. The reactive reads happen AFTER
        // that await, so `<VCNavItems>` can't auto-track them — the
        // explicit `:watch` list re-runs the resolver on every session
        // transition (login/logout, identity change, realm switch), every
        // change of the session's verdicts (`permissionRevision`, e.g. a
        // date or time policy flipping) plus locale changes (so the labels
        // re-translate on language switch).
        const navigation = new Navigation(store, translate);
        const sideItems = () => navigation.getSideItems();
        const sideItemsWatch = [
            () => store.status,
            () => store.permissionRevision,
            () => store.userId,
            () => store.realmManagement,
            () => locale.value,
        ];

        const translationsApp = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.MINUTES },
                { key: TranslatorTranslationAppKey.SECONDS },
                { key: TranslatorTranslationAppKey.API_DOCS },
            ],
        );

        return {
            authenticated,
            tokenExpiresIn,
            docsUrl,
            realmsUrl: buildSectionURLs(LayoutSection.REALMS).overviewUrl,
            sideItems,
            sideItemsWatch,
            translationsApp,
        };
    },
});
</script>
<template>
    <div>
        <div :class="drawer ? 'page-sidebar-drawer' : 'page-sidebar'">
            <!--
                The list scrolls between the realm switcher pinned to the
                sidebar's top and the session row pinned to its foot. The
                drawer adds its top items above the list (`top`) and its
                preferences above the session row (`bottom`).
            -->
            <ARealmSwitcher
                class="sidebar-realm"
                :mode="drawer ? 'inline' : 'popover'"
                :manage-to="realmsUrl"
            />

            <div class="sidebar-body">
                <slot name="top" />

                <!--
                Vertical flex column for the side nav. (Previously
                Bootstrap's `.nav .flex-col` shim; `.nav` is retired —
                VCNavItems is already a flex column via theme-tailwind,
                and `flex flex-wrap flex-col` mirrors the old `.nav` for
                the hand-rolled API-docs list below.)
            -->
                <VCNavItems
                    class="sidebar-menu flex flex-wrap flex-col"
                    :data="sideItems"
                    :watch="sideItemsWatch"
                />

                <div class="mt-auto">
                    <!--
                    The renewal countdown reads the access token's expiry,
                    which a cookie session (plan 088) does not have: the
                    server slides the session itself, so there is nothing
                    to count down to.
                -->
                    <div
                        v-if="authenticated && tokenExpiresIn > 0"
                        class="session-info font-weight-light flex flex-col ms-3 me-3 mb-1 mt-auto"
                    >
                        <small>
                            <VCCountdown :time="tokenExpiresIn">
                                <template #default="props">
                                    <VCIcon
                                        name="fa6-solid:clock"
                                        class="pe-1"
                                    /> <ITranslateT path="authupApp.sessionRenew">
                                        <template #countdown>
                                            <span class="text-success-600">
                                                {{ props.minutes }} {{ translationsApp.minutes }},
                                                {{ props.seconds }} {{ translationsApp.seconds }}
                                            </span>
                                        </template>
                                    </ITranslateT>
                                </template>
                            </VCCountdown>
                        </small>
                    </div>

                    <ul class="sidebar-menu vc-nav-items flex flex-wrap flex-col">
                        <li class="vc-nav-item">
                            <a
                                class="vc-nav-link flex items-center gap-2 text-sm px-3"
                                :href="docsUrl"
                                target="_blank"
                            >
                                <VCIcon name="fa6-solid:file" /> <span class="nav-link-text">{{ translationsApp.apiDocs }}</span>
                            </a>
                        </li>
                    </ul>
                </div>
            </div>

            <slot name="bottom" />

            <PageSessionRow />
        </div>
    </div>
</template>
