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
import { ClientCertificateIdentityType, ClientCertificateIdentityValidator } from '@authup/core-kit';
import type { ClientCertificateIdentity, TrustAnchor } from '@authup/core-kit';
import {
    TranslatorTranslationClientKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { ValidatorGroup } from '@authup/kit';
import { IFieldValidation } from '@ilingo/validup-vue';
import { defineQuery } from '@rapiq/core';
import { useValidup } from '@validup/vue';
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
import { trimCertificateIdentityText } from './helpers.ts';
import { useServerIssues } from '../../../core/index.ts';

const PEM_BEGIN_MARKER = '-----BEGIN CERTIFICATE-----';

export default defineComponent({
    components: {
        AFormSubmit,
        AFormTrustAnchorPicker,
        IFieldValidation,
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
            trustAnchorId: undefined as string | undefined,
            type: ClientCertificateIdentityType.SUBJECT as `${ClientCertificateIdentityType}`,
            value: '' as string | undefined,
            certificate: undefined as string | undefined,
        });

        const v = useValidup(
            new ClientCertificateIdentityValidator({ pathsToInclude: ['trustAnchorId', 'type', 'value', 'certificate'] }),
            form,
            // An empty text is refused rather than counted as left out.
            { group: ValidatorGroup.CREATE, optionalValue: 'undefined' },
        );
        const showServerIssues = useServerIssues(v);

        const text = ref('');

        const busy = ref(false);
        const error = ref<string | null>(null);

        const anchorQuery = computed(() => defineQuery<TrustAnchor>({
            filters: { realmId: props.realmId },
            sorts: { name: 'ASC' },
        }));

        const handleAnchorChange = (input: string[]) => {
            form.trustAnchorId = input[0];
            v.fields.trustAnchorId.$touch();
        };

        const setType = (next: unknown) => {
            v.fields.type.$model.value = next as `${ClientCertificateIdentityType}`;
        };

        const textField = computed(() => (form.certificate === undefined ?
            v.fields.value :
            v.fields.certificate));

        // One input holds either of the two, so the other is always absent.
        const setText = (next: string) => {
            const trimmed = trimCertificateIdentityText(next);
            const isCertificate = trimmed.includes(PEM_BEGIN_MARKER);

            text.value = next;
            form.value = isCertificate ? undefined : trimmed;
            form.certificate = isCertificate ? trimmed : undefined;
            textField.value.$touch();
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        const submit = async () => {
            if (busy.value) {
                return;
            }

            busy.value = true;
            error.value = null;

            try {
                // The verdict of the last change may still be pending.
                const { success } = await v.$validate();
                const { trustAnchorId, ...data } = form;

                if (!success || !trustAnchorId) {
                    return;
                }

                const response = await httpClient.clientCertificateIdentity.create({
                    clientId: props.clientId,
                    trustAnchorId,
                    ...data,
                });

                // The write answers no joined anchor, which the list names it by.
                const trustAnchor = await httpClient.trustAnchor
                    .getOne(trustAnchorId)
                    .then((anchorResponse) => anchorResponse.data)
                    .catch(() => undefined);

                emit('created', trustAnchor ? { ...response.data, trustAnchor } : response.data);
            } catch (e) {
                showServerIssues(e);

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
            setText,
            setType,
            submit,
            text,
            textField,
            translations,
            typeHints,
            typeLabels,
            v,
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

            <IFieldValidation
                v-slot="{ value }"
                :field="v.fields.trustAnchorId"
            >
                <VCFormGroup :validation="value">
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
            </IFieldValidation>

            <IFieldValidation
                v-slot="{ value }"
                :field="v.fields.type"
            >
                <VCFormGroup :validation="value">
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
            </IFieldValidation>

            <IFieldValidation
                v-slot="{ value }"
                :field="textField"
            >
                <VCFormGroup :validation="value">
                    <template #label>
                        {{ translations.certificateIdentityInput }}
                    </template>
                    <VCFormTextarea
                        :model-value="text"
                        :rows="6"
                        @update:model-value="setText"
                    />
                    <template #hint>
                        {{ typeHints[form.type] }}
                    </template>
                </VCFormGroup>
            </IFieldValidation>

            <div class="flex items-center gap-2">
                <AFormSubmit
                    :is-busy="busy"
                    :is-editing="false"
                    :is-invalid="v.$invalid.value"
                    @submit="submit"
                />
                <slot name="actions" />
            </div>
        </fieldset>
    </form>
</template>
