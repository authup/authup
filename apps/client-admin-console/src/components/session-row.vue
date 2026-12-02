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
    injectStore,
    useTranslationsForNamespace,
} from '@authup/client-web-kit';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { storeToRefs } from 'pinia';
import { computed, defineComponent } from 'vue';
import { useAccountConsoleURL } from '../composables/account-console.ts';

// The signed-in user at the foot of the sidebar: a link to the account
// console and the logout. Renders nothing without a session.
export default defineComponent({
    components: { VCIcon, VCLink },
    setup() {
        const store = injectStore();
        const { status, user } = storeToRefs(store);

        const authenticated = computed(() => status.value === StoreAuthStatus.AUTHENTICATED && !!user.value);
        const userName = computed(() => (user.value ? user.value.displayName || user.value.name : ''));

        const accountUrl = useAccountConsoleURL();

        const translations = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.MANAGE_ACCOUNT },
                { key: TranslatorTranslationAppKey.LOGOUT },
            ],
        );

        return {
            accountUrl,
            authenticated,
            translations,
            userName,
        };
    },
});
</script>
<template>
    <div
        v-if="authenticated"
        class="sidebar-session"
    >
        <a
            :href="accountUrl"
            class="sidebar-session-account"
        >
            <VCIcon
                name="fa6-solid:circle-user"
                class="user-glyph"
            />
            <span class="sidebar-session-label">
                <span class="sidebar-session-name">{{ userName }}</span>
                <span class="sidebar-session-hint">{{ translations.manageAccount }}</span>
            </span>
        </a>
        <VCLink
            to="/logout"
            class="sidebar-session-logout"
            :aria-label="translations.logout"
            :title="translations.logout"
        >
            <VCIcon name="fa6-solid:power-off" />
        </VCLink>
    </div>
</template>
