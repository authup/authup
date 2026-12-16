<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import {
    extractErrorContext,
    injectHTTPClient,
    useTranslations,
} from '@authup/client-web-kit';
import { ClientCertificateIdentityType } from '@authup/core-kit';
import type { ClientCertificateIdentity, TrustAnchor } from '@authup/core-kit';
import {
    TranslatorTranslationClientKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { defineQuery } from '@rapiq/core';
import { VCAlert } from '@vuecs/elements';
import {
    VCFormGroup,
    VCFormRadio,
    VCFormRadioGroup,
    VCFormTextarea,
} from '@vuecs/forms';
import {
    computed,
    defineComponent,
    reactive,
    ref,
} from 'vue';
import { AFormSubmit } from '../../utility/index.ts';
import { AFormTrustAnchorPicker } from '../trust-anchor/index.ts';
import { useClientCertificateIdentityTypeLabels } from './composable.ts';

const PEM_PREFIX = '-----BEGIN CERTIFICATE-----';

export default defineComponent({
    components: {
        AFormSubmit,
        AFormTrustAnchorPicker,
        VCAlert,
        VCFormGroup,
        VCFormRadio,
        VCFormRadioGroup,
        VCFormTextarea,
    },
    props: {
        clientId: {
            type: String,
            required: true,
        },
        realmId: {
            type: String,
            required: true,
        },
    },
    emits: {
        created: (_entity: ClientCertificateIdentity) => true,
        failed: (_error: Error) => true,
    },
    setup(props, { emit }) {
        const httpClient = injectHTTPClient();

        const form = reactive({
            trustAnchorId: '',
            type: ClientCertificateIdentityType.SUBJECT as `${ClientCertificateIdentityType}`,
            text: '',
        });

        const busy = ref(false);
        const error = ref<string | null>(null);

        const anchorQuery = computed(() => defineQuery<TrustAnchor>({
            filters: { realmId: props.realmId },
            sorts: { name: 'ASC' },
        }));

        const handleAnchorChange = (input: string[]) => {
            form.trustAnchorId = input[0] ?? '';
        };

        const setType = (next: unknown) => {
            form.type = next as `${ClientCertificateIdentityType}`;
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        const text = computed(() => form.text.trim());
        const isInvalid = computed(() => !form.trustAnchorId || !text.value);

        const submit = async () => {
            if (isInvalid.value || busy.value) {
                return;
            }

            busy.value = true;
            error.value = null;

            try {
                const response = await httpClient.clientCertificateIdentity.create({
                    clientId: props.clientId,
                    trustAnchorId: form.trustAnchorId,
                    type: form.type,
                    ...(text.value.startsWith(PEM_PREFIX) ?
                        { certificate: text.value } :
                        { value: text.value }),
                });

                // The write answers no joined anchor, which the list names it by.
                const trustAnchor = await httpClient.trustAnchor
                    .getOne(form.trustAnchorId)
                    .then((anchorResponse) => anchorResponse.data)
                    .catch(() => undefined);

                emit('created', trustAnchor ? { ...response.data, trustAnchor } : response.data);
            } catch (e) {
                if (e instanceof Error) {
                    error.value = extractErrorContext(e).message ?? e.message;
                }
            } finally {
                busy.value = false;
            }
        };

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.CLIENT,
                key: TranslatorTranslationClientKey.CERTIFICATE_IDENTITY_INPUT,
            },
            {
                namespace: TranslatorTranslationNamespace.CLIENT,
                key: TranslatorTranslationClientKey.CERTIFICATE_IDENTITY_INPUT_HINT_SUBJECT,
            },
            {
                namespace: TranslatorTranslationNamespace.CLIENT,
                key: TranslatorTranslationClientKey.CERTIFICATE_IDENTITY_INPUT_HINT_DNS,
            },
            {
                namespace: TranslatorTranslationNamespace.CLIENT,
                key: TranslatorTranslationClientKey.CERTIFICATE_IDENTITY_INPUT_HINT_URI,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.TYPE,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.TRUST_ANCHOR,
                count: 1,
            },
        ]);

        const typeLabels = useClientCertificateIdentityTypeLabels();

        const typeHints = computed(() => ({
            [ClientCertificateIdentityType.SUBJECT]: translations.certificateIdentityInputHintSubject,
            [ClientCertificateIdentityType.DNS]: translations.certificateIdentityInputHintDns,
            [ClientCertificateIdentityType.URI]: translations.certificateIdentityInputHintUri,
        }));

        return {
            anchorQuery,
            busy,
            error,
            form,
            handleAnchorChange,
            handleFailed,
            isInvalid,
            setType,
            submit,
            translations,
            typeHints,
            typeLabels,
        };
    },
});
</script>

<template>
    <form @submit.prevent="submit">
        <fieldset
            :disabled="busy"
            class="m-0 min-w-0 border-0 p-0"
        >
            <VCAlert
                v-if="error"
                color="error"
                variant="soft"
                class="mb-3"
            >
                {{ error }}
            </VCAlert>

            <VCFormGroup>
                <template #label>
                    {{ translations.trustAnchor }}
                </template>
                <AFormTrustAnchorPicker
                    :value="form.trustAnchorId"
                    :query="anchorQuery"
                    @change="handleAnchorChange"
                    @failed="handleFailed"
                />
            </VCFormGroup>

            <VCFormGroup>
                <template #label>
                    {{ translations.type }}
                </template>
                <VCFormRadioGroup
                    :model-value="form.type"
                    @update:model-value="setType"
                >
                    <VCFormRadio
                        v-for="(label, type) in typeLabels"
                        :key="type"
                        :value="type"
                        :label-content="label"
                        group-tag="label"
                    />
                </VCFormRadioGroup>
            </VCFormGroup>

            <VCFormGroup>
                <template #label>
                    {{ translations.certificateIdentityInput }}
                </template>
                <VCFormTextarea
                    :model-value="form.text"
                    :rows="6"
                    @update:model-value="(next: string) => { form.text = next; }"
                />
                <template #hint>
                    {{ typeHints[form.type] }}
                </template>
            </VCFormGroup>

            <div class="flex items-center gap-2">
                <AFormSubmit
                    :is-busy="busy"
                    :is-editing="false"
                    :is-invalid="isInvalid"
                    @submit="submit"
                />
                <slot name="actions" />
            </div>
        </fieldset>
    </form>
</template>
