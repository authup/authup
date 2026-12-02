<script lang="ts">
import { defineQuery } from '@rapiq/core';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { useEntityNameTranslator, useTranslations, useTranslationsForNamespace } from '@authup/client-web-kit';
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
import { injectAdminConsoleConfig } from '../../di.ts';
import { buildClientAuthorizeURL, copyToClipboard, readClientRedirectURIs } from './client-url.ts';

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
    },
    setup(props) {
        const config = injectAdminConsoleConfig();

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

        const redirectOptions = computed<FormOption[]>(() => readClientRedirectURIs(props.entity.redirectUri)
            .map((entry) => ({ value: entry, label: entry })));

        const redirectUri = ref('');

        watch(redirectOptions, (entries) => {
            const values = entries.map((entry) => String(entry.value));
            const kept = values.includes(redirectUri.value);

            if (!kept) {
                redirectUri.value = values[0] ?? '';
            }
        }, { immediate: true });

        const options = reactive({
            prompt: '',
            uiLocales: '',
            loginHint: '',
            maxAge: '',
            acrValues: '',
        });

        const promptOptions : FormOption[] = PROMPT_VALUES.map((value) => ({ value, label: value }));

        const generatedUrl = computed(() => {
            const maxAge = Number.parseInt(options.maxAge, 10);

            return buildClientAuthorizeURL({
                apiUrl: config.apiUrl,
                clientId: props.entity.id,
                redirectUri: redirectUri.value || undefined,
                scopes: scopes.value,
                prompt: options.prompt || undefined,
                uiLocales: options.uiLocales || undefined,
                loginHint: options.loginHint || undefined,
                maxAge: Number.isNaN(maxAge) ? undefined : maxAge,
                acrValues: options.acrValues || undefined,
            });
        });

        const copied = ref(false);

        const copy = async () => {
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
            redirectOptions,
            redirectUri,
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

        <VCFormGroup v-if="redirectOptions.length > 0">
            <template #label>
                {{ translationsApp.redirectUrl }}
            </template>
            <div data-client-url-redirect-uri>
                <VCFormSelect
                    v-model="redirectUri"
                    :options="redirectOptions"
                />
            </div>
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
