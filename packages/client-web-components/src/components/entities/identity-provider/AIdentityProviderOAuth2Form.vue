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
import { VCFormGroup, VCFormInput, VCFormSection } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import {
    extractValidupResultsFromChild,
    injectHTTPClient,
    onChange,
    useIsEditing,
    useTranslations,
} from '@authup/client-web-kit';
import {
    AFormSubmit,
    defineEntityManager,
    defineEntityVEmitOptions,
    useFormSectionOrder,
} from '../../utility/index.ts';
import AIdentityProviderBasicFields from './AIdentityProviderBasicFields.vue';
import { IDENTITY_PROVIDER_OAUTH2_FORM_SECTIONS } from './constants.ts';
import AIdentityProviderEnrollmentFields from './AIdentityProviderEnrollmentFields.vue';
import AIdentityProviderOAuth2ClientFields from './AIdentityProviderOAuth2ClientFields.vue';
import AIdentityProviderOAuth2EndpointFields from './AIdentityProviderOAuth2EndpointFields.vue';
import { AIdentityProviderPreset } from './AIdentityProviderPreset.ts';
import { AIdentityProviderProtocol } from './AIdentityProviderProtocol.ts';
import { useServerIssues } from '../../../core/index.ts';

export default defineComponent({
    components: {
        VCFormSection,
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
        /**
         * The sections to render, in order: a key of
         * `IDENTITY_PROVIDER_OAUTH2_FORM_SECTIONS`, `submit` for the button,
         * or a custom key with a `section-<key>` slot. The fields live in
         * sub-forms, so a section slot receives the record and `busy`. A
         * hidden section mounts no sub-form, so its fields are neither
         * validated nor submitted (the server refuses a create missing a
         * required one). A replacement registers its validup container under
         * a name the form submits: `basic`, `client`, `endpoint`, `enrollment`.
         */
        sections: {
            type: Array as PropType<string[]>,
            default: undefined,
        },
    },
    emits: defineEntityVEmitOptions<IdentityProvider>(),
    setup(props, ctx) {
        const { order, isCustom } = useFormSectionOrder(() => props.sections, IDENTITY_PROVIDER_OAUTH2_FORM_SECTIONS, ctx.slots);
        const apiClient = injectHTTPClient();
        const manager = defineEntityManager({
            type: EntityType.IDENTITY_PROVIDER,
            setup: ctx,
            props,
            onFailed: (error) => showServerIssues(error),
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
        const showServerIssues = useServerIssues(() => [
            v.$getResultsForChild('basic'),
            v.$getResultsForChild('client'),
            v.$getResultsForChild('endpoint'),
            v.$getResultsForChild('enrollment'),
        ]);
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

        type BasicFields = { assign: (data: Record<string, unknown>) => void };

        const basicFieldsRef = ref<BasicFields | null>(null);
        // A function ref: inside the section loop a named ref would collect an
        // array. A new provider's preset names it whenever the General fields
        // mount, on the first render or once a host shows the section.
        const setBasicFieldsRef = (el: unknown) => {
            const previous = basicFieldsRef.value;

            basicFieldsRef.value = (el as BasicFields | null) ?? null;

            if (!previous && basicFieldsRef.value && !manager.data.value && presetEff.value) {
                basicFieldsRef.value.assign({
                    name: presetEff.value,
                    slug: presetEff.value,
                });
            }
        };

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

            // a provider keeps the realm it was created in
            if (!isEditing.value && props.realmId) {
                data.realmId = props.realmId;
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
            isCustom,
            order,
            translationsSection,
            translations,
            data: manager.data,
            busy: manager.busy,
            isEditing,
            isInvalid,
            protocolEff,
            presetEff,
            redirectUri,
            setBasicFieldsRef,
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

            <template
                v-for="key in order()"
                :key="key"
            >
                <AFormSubmit
                    v-if="key === 'submit'"
                    data-section="submit"
                    :is-busy="busy"
                    :is-editing="isEditing"
                    :is-invalid="isInvalid"
                    @submit="submit"
                />
                <VCFormSection
                    v-else-if="key === 'general'"
                    title-tag="h2"
                    data-section="general"
                    :title="translationsSection.formSectionGeneral"
                    :description="translationsSection.formSectionGeneralHint"
                >
                    <slot
                        name="section-general"
                        :entity="data"
                        :busy="busy"
                    >
                        <template v-if="isEditing">
                            <VCFormGroup class="vc-form-section-full">
                                <template #label>
                                    {{ translations.redirectUrl }}
                                </template>
                                <VCFormInput
                                    :model-value="redirectUri"
                                    :disabled="true"
                                />
                            </VCFormGroup>
                        </template>
                        <div class="vc-form-section-full">
                            <AIdentityProviderBasicFields
                                :ref="setBasicFieldsRef"
                                :entity="data"
                            />
                        </div>
                    </slot>
                </VCFormSection>
                <VCFormSection
                    v-else-if="key === 'enrollment'"
                    title-tag="h2"
                    data-section="enrollment"
                    :title="translationsSection.formSectionEnrollment"
                    :description="translationsSection.formSectionEnrollmentHint"
                >
                    <slot
                        name="section-enrollment"
                        :entity="data"
                        :busy="busy"
                    >
                        <div class="vc-form-section-full">
                            <AIdentityProviderEnrollmentFields
                                :entity="data"
                                :realm-id="realmId"
                            />
                        </div>
                    </slot>
                </VCFormSection>
                <VCFormSection
                    v-else-if="key === 'security'"
                    title-tag="h2"
                    data-section="security"
                    :title="translationsSection.formSectionSecurity"
                    :description="translationsSection.formSectionSecurityHint"
                >
                    <slot
                        name="section-security"
                        :entity="data"
                        :busy="busy"
                    >
                        <div class="vc-form-section-full">
                            <AIdentityProviderOAuth2ClientFields :entity="data" />
                        </div>
                    </slot>
                </VCFormSection>
                <VCFormSection
                    v-else-if="key === 'endpoints' && !presetEff"
                    title-tag="h2"
                    data-section="endpoints"
                    :title="translationsSection.formSectionEndpoints"
                    :description="translationsSection.formSectionEndpointsHint"
                >
                    <slot
                        name="section-endpoints"
                        :entity="data"
                        :busy="busy"
                    >
                        <div class="vc-form-section-full">
                            <AIdentityProviderOAuth2EndpointFields
                                :entity="data"
                                :discovery="oidcEnabled"
                            />
                        </div>
                    </slot>
                </VCFormSection>
                <slot
                    v-else-if="isCustom(key)"
                    :name="`section-${key}`"
                    :entity="data"
                    :busy="busy"
                />
            </template>
        </fieldset>
    </form>
</template>
