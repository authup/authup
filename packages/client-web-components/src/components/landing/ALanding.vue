<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { TranslatorTranslationClientKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { VCIcon } from '@vuecs/icon';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    onBeforeUnmount,
    ref,
} from 'vue';
import { useTranslations } from '@authup/client-web-kit';
import type { ALandingStatus } from './types.ts';

// The page a browser reaches at the API root: where to sign in, the
// enabled consoles and the machine-readable endpoints, all read from the
// deployment status. A disabled console is left out rather than shown
// as a dead link.
export default defineComponent({
    components: { VCIcon },
    props: {
        status: {
            type: Object as PropType<ALandingStatus>,
            required: true,
        },
    },
    setup(props) {
        const host = computed(() => {
            try {
                return new URL(props.status.publicUrl).host;
            } catch {
                return props.status.publicUrl;
            }
        });

        const namespace = TranslatorTranslationNamespace.CLIENT;
        const translations = useTranslations([
            { namespace, key: TranslatorTranslationClientKey.LANDING_TITLE },
            {
                namespace,
                key: TranslatorTranslationClientKey.LANDING_INTRO,
                data: { host },
            },
            { namespace, key: TranslatorTranslationClientKey.LANDING_SIGN_IN },
            { namespace, key: TranslatorTranslationClientKey.LANDING_REGISTER },
            { namespace, key: TranslatorTranslationClientKey.LANDING_ACCOUNT },
            { namespace, key: TranslatorTranslationClientKey.LANDING_ACCOUNT_TEXT },
            { namespace, key: TranslatorTranslationClientKey.LANDING_ADMIN },
            { namespace, key: TranslatorTranslationClientKey.LANDING_ADMIN_TEXT },
            { namespace, key: TranslatorTranslationClientKey.LANDING_ADMIN_OPEN },
            { namespace, key: TranslatorTranslationClientKey.LANDING_DEVELOPERS },
            { namespace, key: TranslatorTranslationClientKey.LANDING_BASE_URL },
            { namespace, key: TranslatorTranslationClientKey.LANDING_COPY },
            { namespace, key: TranslatorTranslationClientKey.LANDING_API_REFERENCE },
            { namespace, key: TranslatorTranslationClientKey.LANDING_OPENID_CONFIGURATION },
            { namespace, key: TranslatorTranslationClientKey.LANDING_OPENAPI_DOCUMENT },
            { namespace, key: TranslatorTranslationClientKey.LANDING_REALMS },
        ]);

        // The account console signs a visitor in on its own, so the account
        // box carries the sign-in and, while registration is on, the sign-up.
        const registerUrl = computed(() => {
            if (!props.status.features.registration) {
                return null;
            }

            return `${props.status.consoles.auth.replace(/\/+$/, '')}/register`;
        });

        // The addresses a client is configured with. The OpenAPI document is
        // listed only while the docs are served.
        const endpoints = computed(() => {
            const items = [
                {
                    key: 'baseUrl',
                    label: translations.landingBaseUrl,
                    url: props.status.publicUrl,
                },
                {
                    key: 'openidConfiguration',
                    label: translations.landingOpenidConfiguration,
                    url: props.status.endpoints.openidConfiguration,
                },
            ];

            if (props.status.endpoints.openapi) {
                items.push({
                    key: 'openapi',
                    label: translations.landingOpenapiDocument,
                    url: props.status.endpoints.openapi,
                });
            }

            items.push({
                key: 'realms',
                label: translations.landingRealms,
                url: props.status.endpoints.realms,
            });

            return items;
        });

        const copiedKey = ref<string | null>(null);
        let copiedTimeout : ReturnType<typeof setTimeout> | undefined;

        const copy = async (key: string, url: string) => {
            try {
                await navigator.clipboard.writeText(url);
            } catch {
                return;
            }

            copiedKey.value = key;

            if (copiedTimeout) {
                clearTimeout(copiedTimeout);
            }

            copiedTimeout = setTimeout(() => {
                copiedKey.value = null;
            }, 2000);
        };

        onBeforeUnmount(() => clearTimeout(copiedTimeout));

        return {
            copiedKey,
            copy,
            endpoints,
            host,
            registerUrl,
            translations,
        };
    },
});
</script>
<template>
    <div class="a-landing">
        <header class="a-landing-header">
            <div class="a-auth-shell-logo a-landing-logo">
                <svg
                    viewBox="0 0 100 100"
                    width="40"
                    height="40"
                    aria-hidden="true"
                >
                    <rect
                        x="8"
                        y="8"
                        width="84"
                        height="84"
                        rx="16"
                        fill="var(--authup-auth-logo-background, #34353a)"
                    />
                    <circle
                        cx="50"
                        cy="42"
                        r="12"
                        fill="#fff"
                    />
                    <path
                        d="M 41 44 L 59 44 L 55 68 L 45 68 Z"
                        fill="#fff"
                    />
                </svg>
                <span class="a-landing-brand">Authup</span>
            </div>
        </header>

        <section class="a-landing-intro">
            <h1 class="a-landing-title">
                {{ translations.landingTitle }}
            </h1>
            <p class="a-landing-lead">
                {{ translations.landingIntro }}
            </p>
        </section>

        <section
            v-if="status.consoles.account || status.consoles.admin"
            class="a-landing-consoles"
        >
            <div
                v-if="status.consoles.account"
                class="a-landing-tile a-landing-tile--primary"
            >
                <div class="a-landing-icon a-landing-icon--primary">
                    <VCIcon name="fa6-solid:user" />
                </div>
                <div class="a-landing-tile-text">
                    <h2 class="a-landing-tile-title">
                        {{ translations.landingAccount }}
                    </h2>
                    <p class="a-landing-muted">
                        {{ translations.landingAccountText }}
                    </p>
                    <div class="a-landing-actions">
                        <a
                            class="a-landing-button a-landing-button--primary"
                            :href="status.consoles.account"
                        >{{ translations.landingSignIn }}</a>
                        <a
                            v-if="registerUrl"
                            class="a-landing-button"
                            :href="registerUrl"
                        >{{ translations.landingRegister }}</a>
                    </div>
                </div>
            </div>
            <div
                v-if="status.consoles.admin"
                class="a-landing-tile"
            >
                <div class="a-landing-icon">
                    <VCIcon name="fa6-solid:table-cells-large" />
                </div>
                <div class="a-landing-tile-text">
                    <h2 class="a-landing-tile-title">
                        {{ translations.landingAdmin }}
                    </h2>
                    <p class="a-landing-muted">
                        {{ translations.landingAdminText }}
                    </p>
                    <div class="a-landing-actions">
                        <a
                            class="a-landing-button"
                            :href="status.consoles.admin"
                        >{{ translations.landingAdminOpen }}</a>
                    </div>
                </div>
            </div>
        </section>

        <section class="a-landing-developers">
            <div class="a-landing-developers-head">
                <h2 class="a-landing-section-title">
                    {{ translations.landingDevelopers }}
                </h2>
                <a
                    v-if="status.endpoints.docs"
                    class="a-landing-docs-link"
                    :href="status.endpoints.docs"
                >{{ translations.landingApiReference }} →</a>
            </div>
            <ul class="a-landing-endpoints">
                <li
                    v-for="endpoint in endpoints"
                    :key="endpoint.key"
                    class="a-landing-endpoint"
                >
                    <span class="a-landing-endpoint-label">{{ endpoint.label }}</span>
                    <a
                        class="a-landing-endpoint-url a-landing-mono"
                        :href="endpoint.url"
                    >{{ endpoint.url }}</a>
                    <button
                        type="button"
                        class="a-landing-copy"
                        :aria-label="`${translations.landingCopy}: ${endpoint.label}`"
                        :title="translations.landingCopy"
                        @click="copy(endpoint.key, endpoint.url)"
                    >
                        <VCIcon
                            v-if="copiedKey === endpoint.key"
                            name="fa6-solid:check"
                        />
                        <VCIcon
                            v-else
                            name="fa6-solid:copy"
                        />
                    </button>
                </li>
            </ul>
        </section>

        <footer class="a-landing-footer">
            <span class="a-landing-version a-landing-mono">Authup v{{ status.version }}</span>
        </footer>
    </div>
</template>
