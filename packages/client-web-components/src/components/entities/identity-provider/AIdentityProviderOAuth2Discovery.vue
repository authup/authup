<!--
  - Copyright (c) 2023-2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { Client } from '@authup/core-http-kit';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationClientKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { isOpenIDProviderMetadata } from '@authup/specs';
import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { useValidup } from '@validup/vue';
import { z } from 'zod';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    ref,
} from 'vue';
import { VCFormGroup, VCFormInput } from '@vuecs/forms';
import { VCAlert } from '@vuecs/elements';
import type { ButtonSize } from '@vuecs/button';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import { IFieldValidation } from '@ilingo/validup-vue';
import { useTranslations } from '@authup/client-web-kit';
import { useTranslate } from '@ilingo/vue';
import { DEFAULT_BUTTON_SIZE } from '../../../core/index.ts';

// Standalone form (not a registered child) — uses its own URL
// validator since `@authup/core-kit` doesn't ship a "discovery URL"
// validator and this is a one-off field whose validation lives in
// the consumer.
class DiscoveryUrlValidator extends Container<{ url: string }> {
    protected override initialize() {
        super.initialize();
        this.mount('url', { optional: true }, createValidator(z.url()));
    }
}

export default defineComponent({
    components: {
        VCFormGroup,
        VCFormInput,
        VCAlert,
        VCButton,
        VCIcon,
        IFieldValidation,
    },
    props: {
        size: {
            type: String as PropType<ButtonSize>,
            default: DEFAULT_BUTTON_SIZE,
        },
    },
    emits: ['lookup', 'failed'],
    setup(_, setup) {
        const busy = ref(false);
        const form = reactive({ url: '' });

        // Detached so it doesn't register with the parent OAuth2 form
        // collector — it's a sibling helper, not part of the submit
        // payload.
        const v = useValidup(new DiscoveryUrlValidator(), form, { detached: true });

        const lookupValid = ref(false);
        const message = ref<string | null>(null);

        const apiClient = new Client();

        const translate = useTranslate();
        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.DISCOVERY,
            },
            {
                namespace: TranslatorTranslationNamespace.ACTION,
                key: TranslatorTranslationActionKey.LOOKUP,
            },
        ]);

        const lookup = async () => {
            if (busy.value || v.fields.url.$invalid.value) {
                return;
            }

            busy.value = true;
            message.value = null;
            lookupValid.value = false;

            try {
                const response = await apiClient.get(form.url);

                if (isOpenIDProviderMetadata(response.data)) {
                    setup.emit('lookup', response.data);
                    lookupValid.value = true;
                }
            } catch (e) {
                lookupValid.value = false;

                if (e instanceof Error) {
                    message.value = await translate({
                        namespace: TranslatorTranslationNamespace.CLIENT,
                        key: TranslatorTranslationClientKey.LOOKUP_FAILED,
                        data: { message: e.message },
                    });
                    setup.emit('failed', e);
                }
            } finally {
                busy.value = false;
            }
        };

        const isDisabled = computed(() => busy.value || !form.url || v.$invalid.value);

        return {
            v,
            message,
            lookupValid,
            isDisabled,
            translations,
            lookup,
        };
    },
});

</script>

<template>
    <div>
        <IFieldValidation
            v-slot="{ value }"
            :field="v.fields.url"
        >
            <VCFormGroup :validation="value">
                <template #label>
                    {{ translations.discovery }}
                </template>
                <VCFormInput
                    v-model="v.fields.url.$model.value"
                    :class="{ 'border-success-600 ring-1 ring-success-500': lookupValid }"
                    placeholder="https://example.com/.well-known/openid-configuration"
                />
            </VCFormGroup>
        </IFieldValidation>
        <VCAlert
            v-if="message"
            color="warning"
            variant="soft"
            size="sm"
            class="mb-3"
        >
            {{ message }}
        </VCAlert>
        <VCButton
            type="button"
            :size="size"
            color="primary"
            class="mb-1"
            :disabled="isDisabled"
            @click.prevent="lookup"
        >
            <VCIcon
                name="fa6-solid:magnifying-glass"
                class="pe-1"
            /> {{ translations.lookup }}
        </VCButton>
    </div>
</template>
