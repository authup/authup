<!--
  - Copyright (c) 2022-2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { Container } from 'validup';
import { useValidup } from '@validup/vue';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    nextTick,
    reactive,
    ref,
} from 'vue';
import type {
    IdentityProvider,
    IdentityProviderPreset,
} from '@authup/core-kit';
import { EntityType, IdentityProviderProtocol, buildIdentityProviderAuthorizeCallbackPath } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { VCFormGroup, VCFormInput } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import {
    extractValidupResultsFromChild,
    injectHTTPClient,
    onChange,
    useIsEditing,
    useTranslations,
} from '@authup/client-web-kit';
import {
    AFormSection,
    AFormSubmit,
    defineEntityManager,
    defineEntityVEmitOptions,
} from '../../utility/index.ts';
import AIdentityProviderBasicFields from './AIdentityProviderBasicFields.vue';
import AIdentityProviderEnrollmentFields from './AIdentityProviderEnrollmentFields.vue';
import AIdentityProviderOAuth2ClientFields from './AIdentityProviderOAuth2ClientFields.vue';
import AIdentityProviderOAuth2EndpointFields from './AIdentityProviderOAuth2EndpointFields.vue';
import { AIdentityProviderPreset } from './AIdentityProviderPreset.ts';
import { AIdentityProviderProtocol } from './AIdentityProviderProtocol.ts';

export default defineComponent({
    components: {
        AFormSection,
        AFormSubmit,
        AIdentityProviderBasicFields,
        AIdentityProviderEnrollmentFields,
        AIdentityProviderOAuth2ClientFields,
        AIdentityProviderOAuth2EndpointFields,
        AIdentityProviderPreset,
        AIdentityProviderProtocol,
        VCFormGroup,
        VCFormInput,
        VCIcon,
    },
    props: {
        entity: {
            type: Object as PropType<IdentityProvider>,
            required: false,
            default: undefined,
        },
        realmId: {
            type: String,
            default: undefined,
        },
        protocol: {
            type: String as PropType<string | null>,
            default: IdentityProviderProtocol.OAUTH2,
        },
        preset: { type: String as PropType<string | null> },
    },
    emits: defineEntityVEmitOptions<IdentityProvider>(),
    setup(props, ctx) {
        const apiClient = injectHTTPClient();
        const manager = defineEntityManager({
            type: EntityType.IDENTITY_PROVIDER,
            setup: ctx,
            props,
        });

        const protocolEff = computed(() => {
            if (manager.data.value) {
                return manager.data.value.protocol;
            }

            return props.protocol;
        });

        const presetEff = computed(() => {
            if (manager.data.value) {
                return manager.data.value.preset;
            }

            return props.preset;
        });

        // Parent collector — see APolicyForm for the same pattern.
        const v = useValidup(new Container(), reactive({}), { stopPropagation: true });
        const isEditing = useIsEditing(manager.data);

        const isInvalid = computed(() => {
            const basic = v.$getResultsForChild('basic');
            const client = v.$getResultsForChild('client');
            const endpoint = v.$getResultsForChild('endpoint');
            const enrollment = v.$getResultsForChild('enrollment');

            return !!basic?.$invalid.value ||
                !!client?.$invalid.value ||
                !!endpoint?.$invalid.value ||
                !!enrollment?.$invalid.value;
        });

        // The redirect_uri authup sends to the external provider is the
        // CALLBACK, the value the operator registers upstream; authorize-out
        // is what starts a login and needs a code request on top.
        const redirectUri = computed<string>(() => {
            if (!manager.data.value) {
                return '';
            }

            const path = buildIdentityProviderAuthorizeCallbackPath(manager.data.value.id);
            const baseURL = (apiClient.getBaseURL() ?? '').replace(/\/+$/, '');

            return `${baseURL}/${path.replace(/^\/+/, '')}`;
        });

        const basicFieldsRef = ref<{ assign: (data: Record<string, unknown>) => void } | null>(null);

        onChange(presetEff, () => {
            if (!basicFieldsRef.value) {
                return;
            }

            if (presetEff.value) {
                basicFieldsRef.value.assign({
                    name: presetEff.value,
                    slug: presetEff.value,
                });

                return;
            }

            basicFieldsRef.value.assign({ name: '', slug: '' });
        });

        function initForm() {
            nextTick(() => {
                if (
                    !manager.data.value &&
                    presetEff.value &&
                    basicFieldsRef.value
                ) {
                    basicFieldsRef.value.assign({
                        name: presetEff.value,
                        slug: presetEff.value,
                    });
                }
            });
        }

        initForm();

        const submit = async () => {
            if (isInvalid.value) {
                return;
            }

            const data: Partial<IdentityProvider> = {
                ...extractValidupResultsFromChild(v, 'basic'),
                ...extractValidupResultsFromChild(v, 'client'),
                ...extractValidupResultsFromChild(v, 'endpoint'),
                ...extractValidupResultsFromChild(v, 'enrollment'),
            };

            if (protocolEff.value) {
                data.protocol = protocolEff.value as IdentityProviderProtocol;
            }

            if (presetEff.value) {
                data.preset = presetEff.value as IdentityProviderPreset;
            }

            await manager.createOrUpdate(data);
        };

        const oidcEnabled = computed(() => protocolEff.value === IdentityProviderProtocol.OIDC);

        const translationsSection = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_ENROLLMENT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_ENROLLMENT_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_SECURITY },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_SECURITY_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_ENDPOINTS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_ENDPOINTS_HINT },
        ]);

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.DETAILS,
            },
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.BASIC,
            },
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.SECURITY,
            },
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.ENDPOINTS,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.REDIRECT_URL,
            },
        ]);

        return {
            translationsSection,
            translations,
            data: manager.data,
            busy: manager.busy,
            isEditing,
            isInvalid,
            protocolEff,
            presetEff,
            redirectUri,
            basicFieldsRef,
            oidcEnabled,
            submit,
        };
    },
});

</script>

<template>
    <form @submit.prevent="submit">
        <!--
            Disabled while a save is pending: the response re-initializes the
            form from the saved snapshot, so an edit typed meanwhile would be
            overwritten.
        -->
        <fieldset
            :disabled="busy"
            class="m-0 min-w-0 border-0 p-0"
        >
            <template v-if="!data">
                <AIdentityProviderPreset
                    v-if="presetEff"
                    :id="presetEff"
                    :key="presetEff"
                >
                    <template #default="element">
                        <div>
                            <h4 class="mb-3">
                                <VCIcon
                                    :name="element.icon"
                                    class="pe-1"
                                /> {{ element.name }}
                            </h4>
                        </div>
                    </template>
                </AIdentityProviderPreset>
                <AIdentityProviderProtocol
                    v-else-if="protocolEff"
                    :id="protocolEff"
                    :key="protocolEff"
                >
                    <template #default="element">
                        <div>
                            <h4 class="mb-3">
                                <VCIcon
                                    :name="element.icon"
                                    class="pe-1"
                                /> {{ element.name }}
                            </h4>
                        </div>
                    </template>
                </AIdentityProviderProtocol>
            </template>

            <AFormSection
                :title="translationsSection.formSectionGeneral"
                :description="translationsSection.formSectionGeneralHint"
            >
                <template v-if="isEditing">
                    <VCFormGroup class="a-form-section-full">
                        <template #label>
                            {{ translations.redirectUrl }}
                        </template>
                        <VCFormInput
                            :model-value="redirectUri"
                            :disabled="true"
                        />
                    </VCFormGroup>
                </template>
                <div class="a-form-section-full">
                    <AIdentityProviderBasicFields
                        ref="basicFieldsRef"
                        :entity="data"
                    />
                </div>
            </AFormSection>
            <AFormSection
                :title="translationsSection.formSectionEnrollment"
                :description="translationsSection.formSectionEnrollmentHint"
            >
                <div class="a-form-section-full">
                    <AIdentityProviderEnrollmentFields
                        :entity="data"
                        :realm-id="realmId"
                    />
                </div>
            </AFormSection>
            <AFormSection
                :title="translationsSection.formSectionSecurity"
                :description="translationsSection.formSectionSecurityHint"
            >
                <div class="a-form-section-full">
                    <AIdentityProviderOAuth2ClientFields :entity="data" />
                </div>
            </AFormSection>
            <AFormSection
                v-if="!presetEff"
                :title="translationsSection.formSectionEndpoints"
                :description="translationsSection.formSectionEndpointsHint"
            >
                <div class="a-form-section-full">
                    <AIdentityProviderOAuth2EndpointFields
                        :entity="data"
                        :discovery="oidcEnabled"
                    />
                </div>
            </AFormSection>

            <AFormSubmit
                :is-busy="busy"
                :is-editing="isEditing"
                :is-invalid="isInvalid"
                @submit="submit"
            />
        </fieldset>
    </form>
</template>
