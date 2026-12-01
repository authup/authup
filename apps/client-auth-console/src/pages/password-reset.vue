<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { useTranslations } from '@authup/client-web-kit';
import { AAuthShell, APasswordResetForm, AWorkflowDisabledNotice } from '@authup/client-web-components';
import type { StatusResponseFeatures } from '@authup/core-http-kit';
import { TranslatorTranslationClientKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { defineComponent } from 'vue';
import { useBasePath } from '../base-path.ts';
import { injectPayload } from '../di.ts';

export default defineComponent({
    components: {
        AAuthShell,
        APasswordResetForm,
        AWorkflowDisabledNotice,
    },
    setup() {
        const payload = injectPayload<{
            features?: StatusResponseFeatures,
            realmId?: string,
            token?: string,
            redirect?: string,
        }>();

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.CLIENT,
                key: TranslatorTranslationClientKey.BACK_TO_LOGIN,
            },
        ]);

        const withBasePath = useBasePath();

        return {
            data: payload.data,
            translations,
            withBasePath,
        };
    },
});
</script>
<template>
    <AAuthShell>
        <APasswordResetForm
            v-if="data.features && data.features.passwordRecovery"
            :realm-id="data.realmId"
            :token="data.token"
        />
        <AWorkflowDisabledNotice v-else />

        <div
            v-if="data.redirect"
            class="text-center"
        >
            <a :href="withBasePath(data.redirect)">{{ translations.backToLogin }}</a>
        </div>
    </AAuthShell>
</template>
