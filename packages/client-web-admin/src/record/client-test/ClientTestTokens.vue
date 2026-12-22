<script lang="ts">
import type { Client } from '@authup/core-kit';
import { ClientAuthMethod } from '@authup/core-kit';
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { useTranslationsForNamespace } from '@authup/client-web-kit';
import { VCButton } from '@vuecs/button';
import { extend } from '@vuecs/core';
import type { DescriptionListItem } from '@vuecs/elements';
import { VCDescriptionList } from '@vuecs/elements';
import { VCFormGroup, VCFormInput } from '@vuecs/forms';
import type { PropType } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { injectAdminContext } from '../../context/index.ts';
import { describeClientTestError } from './error.ts';
import { createTestHTTPClient } from './http.ts';
import { decodeJWT } from './jwt.ts';
import { deleteAttempt } from './attempt.ts';
import type { ClientTestAttempt, ClientTestCallbackResult } from './types.ts';

type TokenSet = {
    access_token?: string,
    refresh_token?: string,
    id_token?: string,
    [key: string]: unknown,
};

const CLAIMS = ['sub', 'scope', 'amr', 'acr', 'exp', 'nonce'];

/**
 * The tokens of a sign-in test: exchanges the received code (or runs the
 * client credentials grant), shows the decoded claims and drives
 * introspection, user info, refresh and revocation with them.
 */
export default defineComponent({
    components: {
        VCButton,
        VCDescriptionList,
        VCFormGroup,
        VCFormInput,
    },
    props: {
        entity: {
            type: Object as PropType<Client>,
            required: true,
        },
        attempt: {
            type: Object as PropType<ClientTestAttempt>,
            default: undefined,
        },
        result: {
            type: Object as PropType<ClientTestCallbackResult>,
            default: undefined,
        },
    },
    setup(props) {
        const client = createTestHTTPClient(injectAdminContext().config.apiUrl);

        const translations = useTranslationsForNamespace(TranslatorTranslationNamespace.APP, [
            { key: TranslatorTranslationAppKey.CLIENT_TEST_EXCHANGE },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_SECRET },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_SECRET_HINT },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_NONCE_MISMATCH },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_INTROSPECT },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_USERINFO },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_REFRESH },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_REVOKE },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_REVOKED },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_CLIENT_CREDENTIALS },
            { key: TranslatorTranslationAppKey.CLIENT_TEST_TLS_HINT },
        ]);

        // a secret client authenticates with a pasted secret; a certificate
        // is nothing the browser can present
        const usesSecret = computed(() => props.entity.authMethod === ClientAuthMethod.SECRET);
        const usesCertificate = computed(() => props.entity.authMethod === ClientAuthMethod.TLS);

        // in memory only: a hashed secret cannot be read back, and a pasted
        // one must not outlive the page
        const secret = ref('');
        const busy = ref(false);
        const error = ref<string>();
        const tokens = ref<TokenSet>();
        const output = ref<{ label: string, value: unknown }>();
        const revoked = ref(false);
        // the code is single-use; another grant's tokens leave it unspent
        const exchanged = ref(false);

        const credentials = () => ({
            client_id: props.entity.id,
            ...(usesSecret.value && secret.value ? { client_secret: secret.value } : {}),
        });

        const run = async (action: () => Promise<void>) => {
            busy.value = true;
            error.value = undefined;

            try {
                await action();
            } catch (e) {
                error.value = describeClientTestError(e);
            } finally {
                busy.value = false;
            }
        };

        const exchange = () => run(async () => {
            if (!props.attempt || !props.result?.code) {
                return;
            }

            tokens.value = await client.token.createWithAuthorizationCode({
                ...credentials(),
                code: props.result.code,
                redirect_uri: props.attempt.redirectUri,
                code_verifier: props.attempt.verifier,
            }) as TokenSet;

            exchanged.value = true;
            revoked.value = false;
            output.value = undefined;

            // a code is single-use: the attempt has nothing left to give
            deleteAttempt(props.attempt.state);
        });

        const runClientCredentials = () => run(async () => {
            tokens.value = await client.token.createWithClientCredentials(credentials()) as TokenSet;
            revoked.value = false;
            output.value = undefined;
        });

        const introspect = () => run(async () => {
            const token = tokens.value?.access_token;

            if (!token) {
                return;
            }

            // the token's own subject may introspect it, whatever credential
            // the console itself holds
            const value = await client.token.introspect(
                { token },
                { authorizationHeader: { type: 'Bearer', token } },
            );

            output.value = { label: translations.clientTestIntrospect, value };
        });

        const userInfo = () => run(async () => {
            const token = tokens.value?.access_token;

            if (!token) {
                return;
            }

            const value = await client.userInfo.get({ type: 'Bearer', token });

            output.value = { label: translations.clientTestUserinfo, value };
        });

        const refresh = () => run(async () => {
            const token = tokens.value?.refresh_token;

            if (!token) {
                return;
            }

            tokens.value = await client.token.createWithRefreshToken({
                ...credentials(),
                refresh_token: token,
            }) as TokenSet;
            output.value = undefined;
        });

        const revoke = () => run(async () => {
            const token = tokens.value?.refresh_token ?? tokens.value?.access_token;

            if (!token) {
                return;
            }

            await client.token.revoke({ ...credentials(), token });

            revoked.value = true;
        });

        const format = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value));

        const resultItems = computed<DescriptionListItem[]>(() => [
            {
                key: 'code',
                label: 'code',
                value: props.result?.code,
                hidden: !props.result?.code,
            },
            {
                key: 'error',
                label: 'error',
                value: props.result?.error,
                hidden: !props.result?.error,
            },
            {
                key: 'errorDescription',
                label: 'error_description',
                value: props.result?.errorDescription,
                hidden: !props.result?.errorDescription,
            },
        ]);

        const decoded = computed(() => {
            const entries : {
                key: string,
                claims: DescriptionListItem[],
                raw: Record<string, unknown>
            }[] = [];

            for (const key of ['access_token', 'id_token', 'refresh_token']) {
                const value = tokens.value?.[key];

                if (typeof value !== 'string') {
                    continue;
                }

                const jwt = decodeJWT(value);

                if (!jwt) {
                    continue;
                }

                entries.push({
                    key,
                    claims: CLAIMS
                        .filter((claim) => typeof jwt.payload[claim] !== 'undefined')
                        .map((claim) => ({
                            key: claim,
                            label: claim,
                            value: format(jwt.payload[claim]),
                        })),
                    raw: jwt.payload,
                });
            }

            return entries;
        });

        const nonceMismatch = computed(() => {
            if (!props.attempt || typeof tokens.value?.id_token !== 'string') {
                return false;
            }

            const jwt = decodeJWT(tokens.value.id_token);

            return !jwt || jwt.payload.nonce !== props.attempt.nonce;
        });

        const formatJSON = (value: unknown) => JSON.stringify(value, null, 2);

        return {
            busy,
            usesCertificate,
            usesSecret,
            decoded,
            error,
            exchange,
            exchanged,
            formatJSON,
            // a token view: monospaced values, columns narrow enough for a
            // claim name and a short value, so the claims of one token line up
            listMinColumnWidth: '12rem',
            listThemeClass: { term: extend('font-mono'), description: extend('font-mono break-all') },
            introspect,
            nonceMismatch,
            output,
            refresh,
            resultItems,
            revoke,
            revoked,
            runClientCredentials,
            secret,
            tokens,
            translations,
            userInfo,
        };
    },
});
</script>
<template>
    <div
        class="flex flex-col gap-3"
        data-client-test-tokens
    >
        <div
            v-if="result"
            data-client-test-result
        >
            <VCDescriptionList
                :items="resultItems"
                :min-column-width="listMinColumnWidth"
                :theme-class="{ term: listThemeClass.term }"
            >
                <template #value-code="{ value }">
                    <span class="font-mono break-all">{{ value }}</span>
                </template>
                <template #value-error="{ value }">
                    <span
                        class="font-mono text-error"
                        data-client-test-callback-error
                    >{{ value }}</span>
                </template>
            </VCDescriptionList>
        </div>

        <p
            v-if="usesCertificate"
            class="text-sm text-fg-muted"
            data-client-test-tls
        >
            {{ translations.clientTestTlsHint }}
        </p>

        <VCFormGroup v-if="usesSecret">
            <template #label>
                {{ translations.clientTestSecret }}
            </template>
            <template #default>
                <VCFormInput
                    v-model="secret"
                    type="password"
                    autocomplete="off"
                    data-client-test-secret
                />
            </template>
            <template #hint>
                {{ translations.clientTestSecretHint }}
            </template>
        </VCFormGroup>

        <div class="flex flex-wrap gap-2">
            <VCButton
                v-if="attempt && result?.code && !exchanged && !usesCertificate"
                color="primary"
                :disabled="busy"
                data-client-test-exchange
                @click="exchange"
            >
                {{ translations.clientTestExchange }}
            </VCButton>
            <VCButton
                v-if="usesSecret"
                variant="outline"
                :disabled="busy || !secret"
                data-client-test-client-credentials
                @click="runClientCredentials"
            >
                {{ translations.clientTestClientCredentials }}
            </VCButton>
            <template v-if="tokens">
                <VCButton
                    variant="outline"
                    :disabled="busy || !tokens.access_token"
                    data-client-test-introspect
                    @click="introspect"
                >
                    {{ translations.clientTestIntrospect }}
                </VCButton>
                <VCButton
                    variant="outline"
                    :disabled="busy || !tokens.access_token"
                    data-client-test-userinfo
                    @click="userInfo"
                >
                    {{ translations.clientTestUserinfo }}
                </VCButton>
                <VCButton
                    variant="outline"
                    :disabled="busy || !tokens.refresh_token"
                    data-client-test-refresh
                    @click="refresh"
                >
                    {{ translations.clientTestRefresh }}
                </VCButton>
                <VCButton
                    variant="outline"
                    color="error"
                    :disabled="busy || revoked"
                    data-client-test-revoke
                    @click="revoke"
                >
                    {{ revoked ? translations.clientTestRevoked : translations.clientTestRevoke }}
                </VCButton>
            </template>
        </div>

        <p
            v-if="error"
            class="text-sm text-error"
            data-client-test-error
        >
            {{ error }}
        </p>
        <p
            v-if="nonceMismatch"
            class="text-sm text-error"
            data-client-test-nonce-mismatch
        >
            {{ translations.clientTestNonceMismatch }}
        </p>

        <div
            v-for="entry in decoded"
            :key="entry.key"
            :data-client-test-token="entry.key"
        >
            <h4 class="text-sm font-semibold font-mono">
                {{ entry.key }}
            </h4>
            <!-- an empty claim stays empty: it is the token's value, not a missing one -->
            <VCDescriptionList
                :items="entry.claims"
                :min-column-width="listMinColumnWidth"
                :theme-class="listThemeClass"
                placeholder=""
            />
            <details>
                <summary class="text-xs text-fg-muted cursor-pointer">
                    JSON
                </summary>
                <pre class="text-xs overflow-auto">{{ formatJSON(entry.raw) }}</pre>
            </details>
        </div>

        <div
            v-if="output"
            data-client-test-output
        >
            <h4 class="text-sm font-semibold">
                {{ output.label }}
            </h4>
            <pre class="text-xs overflow-auto">{{ formatJSON(output.value) }}</pre>
        </div>
    </div>
</template>
