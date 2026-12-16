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
import type { ClientCertificateIdentity, TrustAnchor } from '@authup/core-kit';
import {
    TranslatorTranslationClientKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { defineQuery } from '@rapiq/core';
import { VCAlert } from '@vuecs/elements';
import {
    VCFormGroup,
    VCFormSelect,
    VCFormTextarea,
} from '@vuecs/forms';
import type { FormOption } from '@vuecs/forms';
import {
    computed,
    defineComponent,
    reactive,
    ref,
} from 'vue';
import { AFormSubmit } from '../../utility/index.ts';

const PEM_PREFIX = '-----BEGIN CERTIFICATE-----';
const TRUST_ANCHOR_LIMIT = 50;

export default defineComponent({
    components: {
        AFormSubmit,
        VCAlert,
        VCFormGroup,
        VCFormSelect,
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
            text: '',
        });

        const anchors = ref<TrustAnchor[]>([]);
        const busy = ref(false);
        const error = ref<string | null>(null);

        const loadAnchors = async () => {
            try {
                const response = await httpClient.trustAnchor.getMany(defineQuery<TrustAnchor>({
                    filters: { realmId: props.realmId },
                    sorts: { name: 'ASC' },
                    pagination: { limit: TRUST_ANCHOR_LIMIT },
                }));

                anchors.value = response.data;

                if (response.data.length === 1) {
                    form.trustAnchorId = response.data[0]!.id;
                }
            } catch (e) {
                if (e instanceof Error) {
                    emit('failed', e);
                }
            }
        };

        loadAnchors();

        const anchorOptions = computed<FormOption[]>(() => anchors.value.map((anchor) => ({
            value: anchor.id,
            label: anchor.name,
        })));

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
                    ...(text.value.startsWith(PEM_PREFIX) ?
                        { certificate: text.value } :
                        { subject: text.value }),
                });

                // The write answers no joined anchor, which the list names it by.
                const trustAnchor = anchors.value.find((anchor) => anchor.id === form.trustAnchorId);

                emit('created', trustAnchor ? { ...response.data, trustAnchor } : response.data);
            } catch (e) {
                if (e instanceof Error) {
                    error.value = extractErrorContext(e).message ?? e.message;
                    emit('failed', e);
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
                key: TranslatorTranslationClientKey.CERTIFICATE_IDENTITY_INPUT_HINT,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.TRUST_ANCHOR,
                count: 1,
            },
        ]);

        return {
            anchorOptions,
            busy,
            error,
            form,
            isInvalid,
            submit,
            translations,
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
                <VCFormSelect
                    v-model="form.trustAnchorId"
                    :disabled="busy"
                    :options="anchorOptions"
                />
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
                    {{ translations.certificateIdentityInputHint }}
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
