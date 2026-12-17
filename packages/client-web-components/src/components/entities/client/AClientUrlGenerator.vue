<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { defineQuery, toSafeInteger } from '@rapiq/core';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectHTTPClient,
    useEntityNameTranslator,
    useTranslation,
    useTranslations,
    useTranslationsForNamespace,
} from '@authup/client-web-kit';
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
    useId,
    watch,
} from 'vue';
import { AClientScopes } from '../client-scope/index.ts';
import {
    buildClientAuthorizeURL,
    copyToClipboard,
    findAcceptingRedirectEntry,
    isRedirectPattern,
    readClientRedirectEntries,
} from './client-url.ts';

const PROMPT_VALUES = ['none', 'login', 'consent', 'select_account'];

/**
 * Builds a client's authorize URL as its parts are picked (scopes, one of
 * its registered redirect URIs, the OIDC options), to copy into another
 * system.
 */
export default defineComponent({
    components: {
        AClientScopes,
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
        /** Where the authorize endpoint lives; the injected client's base URL when omitted. */
        apiUrl: {
            type: String,
            default: undefined,
        },
    },
    setup(props) {
        const httpClient = injectHTTPClient();
        const apiUrl = computed(() => props.apiUrl || httpClient.getBaseURL());

        const translateEntityName = useEntityNameTranslator();
        const scopeLabel = (scope: Scope) => translateEntityName(EntityType.SCOPE, scope);

        const translationsDefault = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.SCOPE,
                count: 2,
            },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.COPY },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.COPIED },
        ]);

        const translationsApp = useTranslationsForNamespace(TranslatorTranslationNamespace.APP, [
            { key: TranslatorTranslationAppKey.URL_GENERATOR_HINT },
            { key: TranslatorTranslationAppKey.URL_GENERATOR_OPTIONS },
            { key: TranslatorTranslationAppKey.REDIRECT_URL },
            { key: TranslatorTranslationAppKey.GENERATED_URL },
            { key: TranslatorTranslationAppKey.URL_GENERATOR_REDIRECT_UNMATCHED },
        ]);

        const scopes = ref<string[]>([]);

        const toggleScope = (scope: string) => {
            scopes.value = scopes.value.includes(scope) ?
                scopes.value.filter((entry) => entry !== scope) :
                [...scopes.value, scope];
        };

        const query = computed(() => defineQuery<ClientScope>({
            filters: { clientId: props.entity.id },
            relations: ['scope'],
        }));

        const redirectEntries = computed(() => readClientRedirectEntries(props.entity.redirectUri));
        // a pattern is no redirect URI: only the literal entries are offered
        const redirectSuggestions = computed(() => redirectEntries.value.filter((entry) => !isRedirectPattern(entry)));

        const redirectUri = ref('');

        watch(redirectSuggestions, (entries) => {
            if (!redirectUri.value) {
                redirectUri.value = entries[0] ?? '';
            }
        }, { immediate: true });

        const redirectAcceptedBy = computed(() => (redirectUri.value ?
            findAcceptingRedirectEntry(redirectUri.value, redirectEntries.value) :
            undefined));

        // a warning, not a block: the link may be built ahead of registering it
        const redirectUnmatched = computed(() => !!redirectUri.value && !redirectAcceptedBy.value);

        const redirectMatchedHint = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.URL_GENERATOR_REDIRECT_MATCHED,
            data: { entry: redirectAcceptedBy },
        });

        const suggestionsId = `client-url-redirect-${useId()}`;

        const options = reactive({
            prompt: '',
            uiLocales: '',
            loginHint: '',
            maxAge: '',
            acrValues: '',
        });

        const promptOptions : FormOption[] = PROMPT_VALUES.map((value) => ({ value, label: value }));

        const generatedUrl = computed(() => {
            const maxAge = toSafeInteger(options.maxAge);

            // nothing to build on: the generator still renders, without a url
            if (!apiUrl.value) {
                return '';
            }

            return buildClientAuthorizeURL({
                apiUrl: apiUrl.value,
                clientId: props.entity.id,
                redirectUri: redirectUri.value || undefined,
                scopes: scopes.value,
                prompt: options.prompt || undefined,
                uiLocales: options.uiLocales || undefined,
                loginHint: options.loginHint || undefined,
                maxAge: maxAge.success && maxAge.data >= 0 ? maxAge.data : undefined,
                acrValues: options.acrValues || undefined,
            });
        });

        const copied = ref(false);

        const copy = async () => {
            if (!generatedUrl.value) {
                return;
            }

            copied.value = await copyToClipboard(generatedUrl.value);
        };

        watch(generatedUrl, () => {
            copied.value = false;
        });

        return {
            copied,
            copy,
            generatedUrl,
            options,
            promptOptions,
            query,
            redirectAcceptedBy,
            redirectMatchedHint,
            redirectSuggestions,
            redirectUnmatched,
            redirectUri,
            suggestionsId,
            scopeLabel,
            scopes,
            toggleScope,
            translationsApp,
            translationsDefault,
        };
    },
});
</script>
<template>
    <div
        class="flex flex-col gap-4"
        data-client-url
    >
        <div class="text-sm text-fg-muted">
            {{ translationsApp.urlGeneratorHint }}
        </div>

        <VCFormGroup>
            <template #label>
                {{ translationsApp.generatedUrl }}
            </template>
            <div class="flex gap-2">
                <VCFormInput
                    class="grow font-mono"
                    :model-value="generatedUrl"
                    :readonly="true"
                    data-client-url-generated
                />
                <VCButton
                    variant="outline"
                    data-client-url-copy
                    @click="copy"
                >
                    {{ copied ? translationsDefault.copied : translationsDefault.copy }}
                </VCButton>
            </div>
        </VCFormGroup>

        <VCFormGroup>
            <template #label>
                {{ translationsApp.redirectUrl }}
            </template>
            <div data-client-url-redirect-uri>
                <VCFormInput
                    v-model="redirectUri"
                    type="url"
                    class="font-mono"
                    placeholder="https://"
                    :list="suggestionsId"
                    :aria-invalid="redirectUnmatched ? 'true' : undefined"
                />
                <datalist
                    :id="suggestionsId"
                    data-client-url-redirect-suggestions
                >
                    <option
                        v-for="entry in redirectSuggestions"
                        :key="entry"
                        :value="entry"
                    />
                </datalist>
            </div>
            <small
                v-if="redirectUnmatched"
                class="block text-error"
                data-client-url-redirect-unmatched
            >{{ translationsApp.urlGeneratorRedirectUnmatched }}</small>
            <small
                v-else-if="redirectAcceptedBy"
                class="block text-fg-muted"
                data-client-url-redirect-matched
            >{{ redirectMatchedHint }}</small>
        </VCFormGroup>

        <AClientScopes
            :header="true"
            :query="query"
            :item="{class: ''}"
        >
            <template #header>
                <span>{{ translationsDefault.scope }}</span>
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
                {{ translationsApp.urlGeneratorOptions }}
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
    </div>
</template>
