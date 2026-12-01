<script lang="ts">
import { defineQuery } from '@rapiq/core';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectHTTPClient,
    useEntityNameTranslator,
    useTranslation,
    useTranslations,
    useTranslationsForNamespace,
} from '@authup/client-web-kit';
import { AClientScopes } from '@authup/client-web-components';
import type { Client, ClientScope, Scope } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { VCButton } from '@vuecs/button';
import {
    VCFormGroup,
    VCFormInput,
    VCFormSelect,
    VCFormSwitch,
} from '@vuecs/forms';
import type { FormOption } from '@vuecs/forms';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    ref,
    watch,
} from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { injectAdminConsoleConfig } from '../../di.ts';
import { useErrorToast } from '../../composables/error.ts';
import {
    CLIENT_TEST_CALLBACK_PATH,
    buildAuthorizeURL,
    copyToClipboard,
    createPKCE,
    createRandomString,
    filterLiteralRedirectURIs,
    findCoveringPattern,
    joinRedirectURIs,
    openAuthorizeURL,
    readAttempt,
    readResult,
    saveAttempt,
    splitRedirectURIs,
    toAbsoluteURL,
    withRedirectURI,
    withoutRedirectURI,
} from './client-test/index.ts';
import ClientTestTokens from './client-test/ClientTestTokens.vue';

/**
 * Runs a client's authorization code flow from its Security tab: an
 * explicit switch registers the console's callback as a redirect URI, the
 * request carries PKCE, state and nonce, and the result comes back here.
 */
export default defineComponent({
    components: {
        AClientScopes,
        ClientTestTokens,
        VCButton,
        VCFormGroup,
        VCFormInput,
        VCFormSelect,
        VCFormSwitch,
    },
    props: {
        entity: {
            type: Object as PropType<Client>,
            required: true,
        },
    },
    emits: ['updated', 'failed'],
    setup(props, { emit }) {
        const client = injectHTTPClient();
        const config = injectAdminConsoleConfig();
        const router = useRouter();
        const route = useRoute();
        const errorToast = useErrorToast();

        const translateEntityName = useEntityNameTranslator();
        const scopeLabel = (scope: Scope) => translateEntityName(EntityType.SCOPE, scope);

        const translationsEntity = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.SCOPE,
                count: 2,
            },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.REDIRECT_URL },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.COPY },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.COPIED },
        ]);

        const translations = useTranslationsForNamespace(TranslatorTranslationNamespace.APP, [
            { key: TranslatorTranslationAppKey.CLIENT_TEST_HINT },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_ENABLE },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_ENABLE_HINT },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_BUILT_IN_HINT },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_RUN },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_RUN_HINT },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_RUN_NEW_TAB },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_AUTHORIZE_URL },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_OPTIONS },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_STATE_UNKNOWN },
        ]);

        const callbackURI = toAbsoluteURL(router.resolve(CLIENT_TEST_CALLBACK_PATH).href);

        const redirectURIs = ref<string[]>(splitRedirectURIs(props.entity.redirectUri));

        watch(() => props.entity.redirectUri, (value) => {
            redirectURIs.value = splitRedirectURIs(value);
        });

        const enabled = computed(() => redirectURIs.value.includes(callbackURI));
        const coveringPattern = computed(() => findCoveringPattern(redirectURIs.value, callbackURI));
        const canRun = computed(() => enabled.value || !!coveringPattern.value);

        const coveredHint = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.CLIENT_TEST_COVERED_HINT,
            data: { pattern: coveringPattern },
        });

        const toggling = ref(false);

        const toggle = async (value: boolean) => {
            if (props.entity.builtIn || toggling.value) {
                return;
            }

            const next = value ?
                withRedirectURI(redirectURIs.value, callbackURI) :
                withoutRedirectURI(redirectURIs.value, callbackURI);

            toggling.value = true;

            try {
                const response = await client.client.update(props.entity.id, { redirectUri: joinRedirectURIs(next) });

                redirectURIs.value = splitRedirectURIs(response.data.redirectUri);

                if (value) {
                    redirectUri.value = callbackURI;
                }

                emit('updated', response.data);
            } catch (e) {
                await errorToast.show(e);
            } finally {
                toggling.value = false;
            }
        };

        const scopes = ref<string[]>([]);
        const toggleScope = (scope: string) => {
            scopes.value = scopes.value.includes(scope) ?
                scopes.value.filter((entry) => entry !== scope) :
                [...scopes.value, scope];
        };

        const scopeQuery = computed(() => defineQuery<ClientScope>({
            filters: { clientId: props.entity.id },
            relations: ['scope'],
        }));

        const options = reactive({
            prompt: '',
            uiLocales: '',
            loginHint: '',
            maxAge: '',
            acrValues: '',
        });

        const promptOptions : FormOption[] = [
            { value: 'none', label: 'none' },
            { value: 'login', label: 'login' },
            { value: 'consent', label: 'consent' },
            { value: 'select_account', label: 'select_account' },
        ];

        // the registered URIs a link may name, and the console callback once
        // it is accepted: the one a test run uses
        const redirectOptions = computed<FormOption[]>(() => {
            const entries = filterLiteralRedirectURIs(redirectURIs.value)
                .filter((entry) => entry !== callbackURI)
                .map((entry) => ({ value: entry, label: entry }));

            return canRun.value ?
                [{ value: callbackURI, label: callbackURI }, ...entries] :
                entries;
        });

        const redirectUri = ref('');

        watch(redirectOptions, (entries) => {
            const values = entries.map((entry) => String(entry.value));
            const kept = values.includes(redirectUri.value);

            if (!kept) {
                redirectUri.value = values[0] ?? '';
            }
        }, { immediate: true });

        const isCallback = computed(() => redirectUri.value === callbackURI);

        const buildRequest = () => {
            const maxAge = Number.parseInt(options.maxAge, 10);

            return {
                apiUrl: config.apiUrl,
                clientId: props.entity.id,
                redirectUri: redirectUri.value || undefined,
                scopes: scopes.value,
                prompt: options.prompt || undefined,
                uiLocales: options.uiLocales || undefined,
                loginHint: options.loginHint || undefined,
                maxAge: Number.isNaN(maxAge) ? undefined : maxAge,
                acrValues: options.acrValues || undefined,
            };
        };

        // a plain link to hand to another system, which adds its own state
        // and PKCE; a test run adds them itself
        const authorizeURL = computed(() => buildAuthorizeURL(buildRequest()));

        const copied = ref(false);

        const copy = async () => {
            copied.value = await copyToClipboard(authorizeURL.value);
        };

        watch(authorizeURL, () => {
            copied.value = false;
        });

        const newTab = ref(true);

        const run = async () => {
            if (!canRun.value || !isCallback.value) {
                return;
            }

            const pkce = await createPKCE();
            const state = createRandomString(16);
            const nonce = createRandomString(16);

            saveAttempt({
                clientId: props.entity.id,
                state,
                nonce,
                verifier: pkce.verifier,
                redirectUri: callbackURI,
                scopes: [...scopes.value],
                createdAt: Date.now(),
            });

            openAuthorizeURL(buildAuthorizeURL({
                ...buildRequest(),
                redirectUri: callbackURI,
                state,
                nonce,
                challenge: pkce.challenge,
            }), newTab.value);
        };

        const testState = computed(() => (typeof route.query.test === 'string' ? route.query.test : undefined));
        const attempt = computed(() => (testState.value ? readAttempt(testState.value) : undefined));
        const result = computed(() => (testState.value ? readResult(testState.value) : undefined));
        const unknownState = computed(() => !!testState.value && !result.value);

        return {
            authorizeURL,
            attempt,
            callbackURI,
            canRun,
            coveredHint,
            copied,
            copy,
            coveringPattern,
            enabled,
            isCallback,
            newTab,
            options,
            promptOptions,
            redirectOptions,
            redirectUri,
            result,
            run,
            scopeLabel,
            scopeQuery,
            scopes,
            toggle,
            toggleScope,
            toggling,
            translations,
            translationsEntity,
            unknownState,
        };
    },
});
</script>
<template>
    <div
        class="flex flex-col gap-4"
        data-client-sign-in-test
    >
        <p class="text-sm text-fg-muted">
            {{ translations.clientTestHint }}
        </p>

        <div data-client-test-enable>
            <VCFormSwitch
                :model-value="enabled"
                :disabled="entity.builtIn || toggling"
                :label="true"
                @update:model-value="toggle"
            >
                <template #label="iProps">
                    <label :for="iProps.id">{{ translations.clientTestEnable }}</label>
                </template>
            </VCFormSwitch>
            <small class="block text-fg-muted">
                {{ translations.clientTestEnableHint }}
                <span class="font-mono break-all">{{ callbackURI }}</span>
            </small>
            <small
                v-if="entity.builtIn"
                class="block text-fg-muted"
                data-client-test-built-in
            >{{ translations.clientTestBuiltInHint }}</small>
            <small
                v-if="coveringPattern"
                class="block text-fg-muted"
                data-client-test-covered
            >{{ coveredHint }}</small>
        </div>

        <AClientScopes
            :header="true"
            :query="scopeQuery"
            :item="{class: ''}"
        >
            <template #header>
                <span>{{ translationsEntity.scope }}</span>
            </template>
            <template #item="props">
                <VCFormSwitch
                    :label="true"
                    :model-value="scopes.includes(props.data.scope.name)"
                    @update:model-value="toggleScope(props.data.scope.name)"
                >
                    <template #label="iProps">
                        <label :for="iProps.id">
                            {{ scopeLabel(props.data.scope) }}
                            <small
                                v-if="scopeLabel(props.data.scope) !== props.data.scope.name"
                                class="block text-fg-muted"
                            >{{ props.data.scope.name }}</small>
                        </label>
                    </template>
                </VCFormSwitch>
            </template>
        </AClientScopes>

        <details>
            <summary class="text-sm font-semibold cursor-pointer">
                {{ translations.clientTestOptions }}
            </summary>
            <div class="grid gap-2 mt-2">
                <VCFormGroup>
                    <template #label>
                        prompt
                    </template>
                    <VCFormSelect
                        v-model="options.prompt"
                        :options="promptOptions"
                    />
                </VCFormGroup>
                <VCFormGroup>
                    <template #label>
                        ui_locales
                    </template>
                    <VCFormInput v-model="options.uiLocales" />
                </VCFormGroup>
                <VCFormGroup>
                    <template #label>
                        login_hint
                    </template>
                    <VCFormInput v-model="options.loginHint" />
                </VCFormGroup>
                <VCFormGroup>
                    <template #label>
                        max_age
                    </template>
                    <VCFormInput
                        v-model="options.maxAge"
                        type="number"
                    />
                </VCFormGroup>
                <VCFormGroup>
                    <template #label>
                        acr_values
                    </template>
                    <VCFormInput v-model="options.acrValues" />
                </VCFormGroup>
            </div>
        </details>

        <VCFormGroup v-if="redirectOptions.length > 0">
            <template #label>
                {{ translationsEntity.redirectUrl }}
            </template>
            <div data-client-test-redirect-uri>
                <VCFormSelect
                    v-model="redirectUri"
                    :options="redirectOptions"
                />
            </div>
        </VCFormGroup>

        <VCFormGroup>
            <template #label>
                {{ translations.clientTestAuthorizeUrl }}
            </template>
            <div class="flex gap-2">
                <VCFormInput
                    class="grow font-mono"
                    :model-value="authorizeURL"
                    :readonly="true"
                    data-client-test-authorize-url
                />
                <VCButton
                    variant="outline"
                    data-client-test-copy
                    @click="copy"
                >
                    {{ copied ? translationsEntity.copied : translationsEntity.copy }}
                </VCButton>
            </div>
        </VCFormGroup>

        <div class="flex flex-wrap items-center gap-3">
            <VCButton
                color="primary"
                :disabled="!canRun || !isCallback"
                data-client-test-run
                @click="run"
            >
                {{ translations.clientTestRun }}
            </VCButton>
            <VCFormSwitch
                v-model="newTab"
                :label="true"
            >
                <template #label="iProps">
                    <label :for="iProps.id">{{ translations.clientTestRunNewTab }}</label>
                </template>
            </VCFormSwitch>
        </div>
        <small
            v-if="!isCallback"
            class="text-fg-muted"
            data-client-test-run-hint
        >{{ translations.clientTestRunHint }}</small>

        <p
            v-if="unknownState"
            class="text-sm text-error"
            data-client-test-unknown-state
        >
            {{ translations.clientTestStateUnknown }}
        </p>

        <ClientTestTokens
            :key="$route.fullPath"
            :entity="entity"
            :attempt="attempt"
            :result="result"
        />
    </div>
</template>
