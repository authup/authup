<script lang="ts">
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { useTranslationsForNamespace } from '@authup/client-web-kit';
import { defineComponent, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSectionURLs } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { readAttempt, saveResult } from '../../record/client-test/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

function readQueryValue(value: unknown) : string | undefined {
    return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/**
 * Where the authorization server sends a sign-in test's result: a result
 * for a test started in this tab is handed to the client's authorization
 * view, or to its record page where the section has none. Any other is refused.
 */
export default defineComponent({
    setup() {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.CLIENTS);
        const route = useRoute();
        const router = useRouter();

        const translations = useTranslationsForNamespace(TranslatorTranslationNamespace.APP, [
            { key: TranslatorTranslationAppKey.CLIENT_TEST_STATE_UNKNOWN },
        ]);

        const refused = ref(false);

        // the started test is stored in the browser, which a server render cannot read
        onMounted(() => {
            const state = readQueryValue(route.query.state);
            const attempt = state ? readAttempt(state) : undefined;

            if (!state || !attempt) {
                refused.value = true;

                return;
            }

            saveResult(state, {
                code: readQueryValue(route.query.code),
                error: readQueryValue(route.query.error),
                errorDescription: readQueryValue(route.query.error_description),
            });

            const view = context.findSection(AdminSectionName.CLIENTS)?.views
                ?.find((entry) => entry.key === 'authorization');

            router.replace({
                path: context.buildRecordURL(
                    AdminSectionName.CLIENTS,
                    encodeURIComponent(attempt.clientId),
                    ...(view ? [view.tab, view.key] : []),
                ) ?? sectionUrls.overviewUrl,
                ...(view ? { query: { test: state } } : {}),
            });
        });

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
