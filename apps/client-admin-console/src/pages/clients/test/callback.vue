<script lang="ts">
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { useTranslationsForNamespace } from '@authup/client-web-kit';
import { defineComponent, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { readClientTestAttempt, saveClientTestResult } from '@authup/client-web-admin';

function readQueryValue(value: unknown) : string | undefined {
    return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/**
 * Where the authorization server sends a sign-in test's result: a result
 * for a test started in this tab is handed to the client's Security tab,
 * any other is refused.
 */
export default defineComponent({
    setup() {
        const route = useRoute();
        const router = useRouter();

        const translations = useTranslationsForNamespace(TranslatorTranslationNamespace.APP, [
            { key: TranslatorTranslationAppKey.CLIENT_TEST_STATE_UNKNOWN },
        ]);

        const state = readQueryValue(route.query.state);
        const attempt = state ? readClientTestAttempt(state) : undefined;
        const refused = ref(!attempt);

        if (state && attempt) {
            saveClientTestResult(state, {
                code: readQueryValue(route.query.code),
                error: readQueryValue(route.query.error),
                errorDescription: readQueryValue(route.query.error_description),
            });

            router.replace({
                path: `/clients/${encodeURIComponent(attempt.clientId)}/security/authorization`,
                query: { test: state },
            });
        }

        return { refused, translations };
    },
});
</script>
<template>
    <div
        v-if="refused"
        class="text-sm text-error"
        data-client-test-callback-refused
    >
        {{ translations.clientTestStateUnknown }}
    </div>
</template>
