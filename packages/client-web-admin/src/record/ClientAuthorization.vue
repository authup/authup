<script lang="ts">
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { useTranslationsForNamespace } from '@authup/client-web-kit';
import type { Client } from '@authup/core-kit';
import { VCButton } from '@vuecs/button';
import type { PropType } from 'vue';
import { defineComponent, ref } from 'vue';
import { useRoute } from 'vue-router';
import ClientSignInTest from './ClientSignInTest.vue';
import { AClientUrlGenerator as ClientUrlGenerator } from '@authup/client-web-components';

type ClientAuthorizationMode = 'url' | 'test';

/**
 * A client's authorization tools: the URL generator, to build a link for
 * another system, and the test run, to sign in through the console. A
 * returning test (`?test=`) opens on the test run.
 */
export default defineComponent({
    components: {
        ClientSignInTest,
        ClientUrlGenerator,
        VCButton,
    },
    props: {
        entity: {
            type: Object as PropType<Client>,
            required: true,
        },
    },
    emits: ['updated', 'failed'],
    setup(_props, { emit }) {
        const route = useRoute();

        const mode = ref<ClientAuthorizationMode>(typeof route.query.test === 'string' ? 'test' : 'url');

        const translations = useTranslationsForNamespace(TranslatorTranslationNamespace.APP, [
            { key: TranslatorTranslationAppKey.URL_GENERATOR },
            { key: TranslatorTranslationAppKey.CLIENT_TEST },
        ]);

        return {
            handleFailed: (e: Error) => emit('failed', e),
            handleUpdated: (entity: Client) => emit('updated', entity),
            mode,
            translations,
        };
    },
});
</script>
<template>
    <div
        class="flex flex-col gap-4"
        data-client-authorization
    >
        <div
            class="flex gap-2"
            role="tablist"
        >
            <VCButton
                size="sm"
                role="tab"
                :aria-selected="mode === 'url'"
                :variant="mode === 'url' ? 'solid' : 'outline'"
                data-client-authorization-mode="url"
                @click="mode = 'url'"
            >
                {{ translations.urlGenerator }}
            </VCButton>
            <VCButton
                size="sm"
                role="tab"
                :aria-selected="mode === 'test'"
                :variant="mode === 'test' ? 'solid' : 'outline'"
                data-client-authorization-mode="test"
                @click="mode = 'test'"
            >
                {{ translations.clientTest }}
            </VCButton>
        </div>

        <ClientUrlGenerator
            v-if="mode === 'url'"
            :entity="entity"
        />
        <ClientSignInTest
            v-else
            :entity="entity"
            @updated="handleUpdated"
            @failed="handleFailed"
        />
    </div>
</template>
