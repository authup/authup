<!--
  - Copyright (c) 2026.
  -  Author Peter Placzek (tada5hi)
  -  For the full copyright and license information,
  -  view the LICENSE file that was distributed with this source code.
  -->

<script lang="ts">
import {
    type PropType,
    computed,
    defineComponent,
    onMounted,
    reactive,
    useId,
    watch,
} from 'vue';
import { useValidup } from '@validup/vue';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationClientKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectStore,
    storeToRefs,
    useIsEditing,
    useTranslations,
    useTranslationsForNamespace,
    useUpdatedAt,
} from '@authup/client-web-kit';
import { assignFormProperties, useServerIssues } from '../../../core/index.ts';
import {
    type Client,
    ClientAuthMethod,
    ClientSecretMode,
    ClientTokenBindingMethod,
    ClientValidator,
    EntityType,
    type Path,
    type Policy,
    buildClientCertificateURI,
    getClientSecretMode,
} from '@authup/core-kit';
import { defineQuery } from '@rapiq/core';
import { OAuth2TokenGrant } from '@authup/specs';
import { storeParam } from '@vuecs/core';
import type { FormOption } from '@vuecs/forms';
import {
    VCFormCheckbox,
    VCFormCheckboxGroup,
    VCFormSection,
    VCFormSwitchRow,
} from '@vuecs/forms';
import {
    ValidatorGroup,
    generateName,
    generateSecret,
} from '@authup/kit';
import { AFormPathPicker } from '../path/index.ts';
import { AFormRealmPicker } from '../realm/index.ts';
import AFormPolicyPicker from '../policy/AFormPolicyPicker.vue';
import AClientSecretRotate from './AClientSecretRotate.vue';
import {
    AFormInputList,
    AFormSubmit,
    ANameInput,
    ASecretInput,
    defineEntityManager,
    defineEntityVEmitOptions,
    useFormSectionOrder,
} from '../../utility/index.ts';
import { IFieldValidation } from '@ilingo/validup-vue';
import { CLIENT_FORM_SECTIONS } from './constants.ts';

export default defineComponent({
    components: {
        VCFormSwitchRow,
        AClientSecretRotate,
        VCFormSection,
        AFormSubmit,
        ANameInput,
        AFormPathPicker,
        AFormPolicyPicker,
        ASecretInput,
        AFormRealmPicker,
        AFormInputList,
        VCFormCheckbox,
        VCFormCheckboxGroup,

        IFieldValidation,
    },
    props: {
        name: {
            type: String,
            default: undefined,
        },
        entity: {
            type: Object as PropType<Client>,
            default: undefined,
        },
        realmId: {
            type: String,
            default: undefined,
        },
        /**
         * The sections to render, in order: a key of `CLIENT_FORM_SECTIONS`,
         * `submit` for the button, or a custom key with a `section-<key>`
         * slot. Hiding a section keeps its fields' validation, so hiding one
         * with a required field leaves the form unsubmittable.
         */
        sections: {
            type: Array as PropType<string[]>,
            default: undefined,
        },
    },
    emits: defineEntityVEmitOptions<Client>(),
    setup(props, ctx) {
        const { order, isCustom } = useFormSectionOrder(() => props.sections, CLIENT_FORM_SECTIONS, ctx.slots);
        const nameSeed = useId();
        const form = reactive({
            active: true,
            name: '',
            displayName: '',
            description: '',
            realmId: '',
            redirectUri: '',
            postLogoutRedirectUri: '',
            backchannelLogoutUri: null as string | null,
            baseUrl: null as string | null,
            authMethod: ClientAuthMethod.SECRET as `${ClientAuthMethod}`,
            tokenBindingMethod: ClientTokenBindingMethod.NONE as `${ClientTokenBindingMethod}`,
            secret: '',
            secretHashed: false,
            grantTypes: null as string | null,
            accessPolicyId: null as string | null,
            pathId: null as string | null,
        });

        const manager = defineEntityManager({
            type: EntityType.CLIENT,
            setup: ctx,
            props,
            onFailed: (error) => showServerIssues(error),
        });

        const isEditing = useIsEditing(manager.data);

        // Shared `ClientValidator` from `@authup/core-kit`. Reactive
        // `group` flips between CREATE / UPDATE so the validator's
        // per-mount optional-ness matches the form's mode.
        const v = useValidup(
            new ClientValidator(),
            form,
            { group: computed(() => (isEditing.value ? ValidatorGroup.UPDATE : ValidatorGroup.CREATE)) },
        );
        const showServerIssues = useServerIssues(v);

        const store = injectStore();
        const storeRefs = storeToRefs(store);

        const updatedAt = useUpdatedAt(() => props.entity);

        const isNameFixed = computed(() => !!props.name && props.name.length > 0);
        // an existing client keeps its realm; an entity without an id is a template
        const realmId = computed(() => (isEditing.value ?
            manager.data.value?.realmId :
            props.realmId || manager.data.value?.realmId || storeRefs.realmId.value));

        // The storage mode is fixed at creation and changes only through the
        // rotation endpoint, so an update may write the secret of a PLAIN
        // client alone; every other secret client rotates through the dialog.
        // A row without the key is one the reader may not see the secret of
        // (`null` means it holds none), so the blank field is no new value.
        const isSecretWithheld = computed(() => isEditing.value &&
            !!manager.data.value &&
            typeof manager.data.value.secret === 'undefined');
        const isSecretEditable = computed(() => !isEditing.value || (
            !!manager.data.value &&
            !isSecretWithheld.value &&
            getClientSecretMode(manager.data.value) === ClientSecretMode.PLAIN
        ));
        const isSecretRotatable = computed(() => isEditing.value &&
            manager.data.value?.authMethod === ClientAuthMethod.SECRET);

        // A folder or policy of another realm is refused, so neither outlives
        // the realm it was picked in.
        function resetRealmPicks() {
            form.pathId = null;
            form.accessPolicyId = null;
        }

        function initForm() {
            if (props.name) {
                form.name = props.name;
            }

            assignFormProperties(form, manager.data.value, { fields: v.fields });

            if (form.name.length === 0) {
                form.name = generateName(nameSeed);
            }

            form.realmId = realmId.value ?? '';

            // a template may come from another realm
            if (!isEditing.value && manager.data.value?.realmId && manager.data.value.realmId !== form.realmId) {
                resetRealmPicks();
            }
        }

        // Secrets must stay unpredictable, so they can't be seeded from a
        // hydration-stable value the way names are. Generate the initial secret
        // client-side only to keep full entropy without an SSR hydration mismatch.
        onMounted(() => {
            if (form.authMethod === ClientAuthMethod.SECRET && form.secret.length === 0) {
                form.secret = generateSecret();
            }
        });

        const isSecretAuthentication = computed(() => form.authMethod === ClientAuthMethod.SECRET);
        const isTLSAuthentication = computed(() => form.authMethod === ClientAuthMethod.TLS);

        watch(isSecretAuthentication, (val, oldValue) => {
            if (val === oldValue) {
                return;
            }

            if (val) {
                form.secret = manager.data.value?.secret || generateSecret();
            } else {
                form.secret = '';
                form.secretHashed = false;
            }
        });

        watch(
            updatedAt,
            (val, oldVal) => {
                if (!val || val === oldVal) {
                    return;
                }

                manager.data.value = props.entity;
                initForm();
            },
        );

        initForm();

        // An open create form follows the realm it is given.
        watch(realmId, (value) => {
            if (!isEditing.value) {
                form.realmId = value ?? '';
            }
        });

        // after the form is filled: its own values are no realm change
        watch(() => form.realmId, () => {
            if (!isEditing.value) {
                resetRealmPicks();
            }
        });

        // An update never carries the mode, and carries the secret only when
        // the client is plain and the field changed: the server answers 400
        // to a secret on a hashed client, and an unchanged echo of a plain
        // one would only re-save what is already stored.
        const buildPayload = () : Partial<Client> => {
            const payload : Partial<Client> = { ...form };

            if (!isEditing.value) {
                return payload;
            }

            delete payload.secretHashed;

            const changed = form.secret !== (manager.data.value?.secret ?? '');

            if (!changed || !isSecretEditable.value) {
                delete payload.secret;
            }

            return payload;
        };

        const submit = async () => {
            if (v.$invalid.value) {
                return;
            }

            await manager.createOrUpdate(buildPayload());

            assignFormProperties(form, manager.data.value, { fields: v.fields });
        };

        // the dialog answers with the rotated entity: adopt it the way an
        // update does, so the parent refreshes and the form re-hydrates.
        const handleSecretRotated = (entity: Client) => {
            manager.data.value = entity;
            manager.updated(entity);
            initForm();
        };

        const translationsClient = useTranslationsForNamespace(
            TranslatorTranslationNamespace.CLIENT,
            [
                { key: TranslatorTranslationClientKey.NAME_HINT },
                { key: TranslatorTranslationClientKey.DESCRIPTION_HINT },
                { key: TranslatorTranslationClientKey.REDIRECT_URI_HINT },
                { key: TranslatorTranslationClientKey.POST_LOGOUT_REDIRECT_URI_HINT },
                { key: TranslatorTranslationClientKey.BASE_URL_HINT },
                { key: TranslatorTranslationClientKey.BACKCHANNEL_LOGOUT_URI_HINT },
                { key: TranslatorTranslationClientKey.AUTH_METHOD },
                { key: TranslatorTranslationClientKey.AUTH_METHOD_NONE },
                { key: TranslatorTranslationClientKey.AUTH_METHOD_SECRET },
                { key: TranslatorTranslationClientKey.AUTH_METHOD_TLS },
                { key: TranslatorTranslationClientKey.TOKEN_BINDING_METHOD },
                { key: TranslatorTranslationClientKey.TOKEN_BINDING_METHOD_NONE },
                { key: TranslatorTranslationClientKey.TOKEN_BINDING_METHOD_TLS },
                { key: TranslatorTranslationClientKey.CLIENT_CERTIFICATE_URI },
                { key: TranslatorTranslationClientKey.CLIENT_CERTIFICATE_URI_HINT },
                { key: TranslatorTranslationClientKey.IS_ACTIVE },
                { key: TranslatorTranslationClientKey.HASH_SECRET },
                { key: TranslatorTranslationClientKey.SECRET_HASHED_HINT },
                { key: TranslatorTranslationClientKey.GRANT_TYPES_HINT },
                { key: TranslatorTranslationClientKey.GRANT_TYPE_DEVICE_CODE },
                { key: TranslatorTranslationClientKey.GRANT_TYPE_TOKEN_EXCHANGE },
                { key: TranslatorTranslationClientKey.CLIENT_ACCESS_POLICY_HINT },
            ],
        );

        const translationsHint = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.CLIENT_ACTIVE_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.CLIENT_HASH_SECRET_HINT },
        ]);

        const translationsDefault = useTranslations(
            [
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.NAME,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.DISPLAY_NAME,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.DESCRIPTION,
                },
                {
                    namespace: TranslatorTranslationNamespace.ENTITY,
                    key: TranslatorTranslationEntityKey.REALM,
                    count: 1,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.REDIRECT_URIS,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.POST_LOGOUT_REDIRECT_URIS,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.BASE_URL,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.BACKCHANNEL_LOGOUT_URI,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.SECRET,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.GRANT_TYPES,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.ACCESS_POLICY,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.PATH,
                },
            ],
        );

        const translationsApp = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.PATH_HINT },
                { key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL },
                { key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL_HINT },
                { key: TranslatorTranslationAppKey.FORM_SECTION_URLS },
                { key: TranslatorTranslationAppKey.FORM_SECTION_URLS_HINT },
                { key: TranslatorTranslationAppKey.FORM_SECTION_AUTHENTICATION },
                { key: TranslatorTranslationAppKey.FORM_SECTION_AUTHENTICATION_HINT },
                { key: TranslatorTranslationAppKey.FORM_SECTION_ACCESS },
                { key: TranslatorTranslationAppKey.FORM_SECTION_ACCESS_HINT },
            ],
        );

        const redirectUris = computed(() => storeParam.array()
            .parse((v.fields.redirectUri.$model.value as string | null | undefined) ?? ''));

        const postLogoutRedirectUris = computed(() => storeParam.array()
            .parse((v.fields.postLogoutRedirectUri.$model.value as string | null | undefined) ?? ''));

        // `grantTypes` is a space/comma-delimited allowlist column; `null` (no
        // selection) means allow-all, so an emptied selection must clear the
        // column rather than persist an empty string.
        const grantTypeSelection = computed<string[]>(() => {
            const value = v.fields.grantTypes.$model.value as string | null | undefined;

            return value ? value.split(/[\s,]+/).filter(Boolean) : [];
        });

        // Unknown tokens (a grant authup does not implement yet) stay rendered
        // as checked options, so opening the form never silently strips them.
        const grantTypeOptions = computed<string[]>(() => [
            ...new Set<string>([
                ...Object.values(OAuth2TokenGrant),
                ...grantTypeSelection.value,
            ]),
        ]);

        // The value stays the URN; only the two URN grants need a label.
        const grantTypeLabels = computed<Record<string, string>>(() => ({
            [OAuth2TokenGrant.DEVICE_CODE]: translationsClient.grantTypeDeviceCode,
            [OAuth2TokenGrant.TOKEN_EXCHANGE]: translationsClient.grantTypeTokenExchange,
        }));

        const setGrantTypes = (input: unknown[]) => {
            const values = (input as string[]).filter(Boolean);

            v.fields.grantTypes.$model.value = values.length > 0 ? values.join(' ') : null;
        };

        const policyQuery = computed(() => defineQuery<Policy>({ filters: { realmId: [...(form.realmId ? [form.realmId] : []), null] } }));

        // The realm the folder picker scopes to, '' while a create form has
        // none yet. That empty value is what hides the picker: there are no
        // global folders, so an unscoped query would ask for `realmId = ''`
        // against a uuid column.
        const resolvedRealmId = computed<string>(() => form.realmId || '');

        // A folder is realm bound, so the picker lists the tree of that realm.
        // Unlike the realm picker it renders on edit too: a client is movable
        // between folders.
        const pathQuery = computed(() => defineQuery<Path>({ filters: { realmId: [resolvedRealmId.value] } }));

        const authMethodOptions = computed<FormOption[]>(() => [
            { value: ClientAuthMethod.NONE, label: translationsClient.authMethodNone },
            { value: ClientAuthMethod.SECRET, label: translationsClient.authMethodSecret },
            { value: ClientAuthMethod.TLS, label: translationsClient.authMethodTls },
        ]);
        const tokenBindingMethodOptions = computed<FormOption[]>(() => [
            { value: ClientTokenBindingMethod.NONE, label: translationsClient.tokenBindingMethodNone },
            { value: ClientTokenBindingMethod.TLS, label: translationsClient.tokenBindingMethodTls },
        ]);
        const clientCertificateURI = computed(() => (manager.data.value ?
            buildClientCertificateURI(manager.data.value.id) :
            ''));

        return {
            isCustom,
            order,
            translationsHint,
            translationsApp,
            translationsDefault,
            translationsClient,
            v,
            data: manager.data,
            isNameFixed,
            isBusy: manager.busy,
            isEditing,
            isSecretAuthentication,
            isTLSAuthentication,
            isSecretEditable,
            isSecretRotatable,
            isSecretWithheld,
            handleSecretRotated,
            authMethodOptions,
            tokenBindingMethodOptions,
            clientCertificateURI,
            redirectUris,
            postLogoutRedirectUris,
            grantTypeSelection,
            grantTypeOptions,
            grantTypeLabels,
            setGrantTypes,
            pathQuery,
            policyQuery,
            resolvedRealmId,
            submit,
        };
    },
});
</script>
<template>
    <!--
        Disabled while a save is pending: the response re-initializes the
        form from the saved snapshot, so an edit typed meanwhile would be
        overwritten.
    -->
    <fieldset
        :disabled="isBusy"
        class="m-0 min-w-0 border-0 p-0"
    >
        <template
            v-for="key in order()"
            :key="key"
        >
            <div v-if="key === 'submit'">
                <AFormSubmit
                    data-section="submit"
                    :is-busy="isBusy"
                    :is-editing="isEditing"
                    :is-invalid="v.$invalid.value"
                    @submit="submit"
                />
            </div>
            <VCFormSection
                v-else-if="key === 'general'"
                title-tag="h2"
                data-section="general"
                :title="translationsApp.formSectionGeneral"
                :description="translationsApp.formSectionGeneralHint"
            >
                <slot
                    name="section-general"
                    :fields="v.fields"
                    :busy="isBusy"
                >
                    <div class="vc-form-section-full">
                        <template v-if="data">
                            <VCFormGroup>
                                <template #label>
                                    ID
                                </template>
                                <VCFormInput
                                    :model-value="data.id"
                                    :disabled="true"
                                />
                            </VCFormGroup>
                        </template>
                    </div>
                    <IFieldValidation
                        v-slot="{ value }"
                        :field="v.fields.name"
                    >
                        <VCFormGroup :validation="value">
                            <template #label>
                                {{ translationsDefault.name }}
                            </template>
                            <ANameInput
                                v-model="v.fields.name.$model.value"
                                :disabled="isNameFixed"
                            />
                            <template #hint>
                                {{ translationsClient.nameHint }}
                            </template>
                        </VCFormGroup>
                    </IFieldValidation>
                    <IFieldValidation
                        v-slot="{ value }"
                        :field="v.fields.displayName"
                    >
                        <VCFormGroup :validation="value">
                            <template #label>
                                {{ translationsDefault.displayName }}
                            </template>
                            <VCFormInput
                                :model-value="v.fields.displayName.$model.value ?? ''"
                                :disabled="isNameFixed"
                                @update:model-value="(next: string) => { v.fields.displayName.$model.value = next; }"
                            />
                        </VCFormGroup>
                    </IFieldValidation>
                    <div class="vc-form-section-full">
                        <IFieldValidation
                            v-slot="{ value }"
                            :field="v.fields.description"
                        >
                            <VCFormGroup :validation="value">
                                <template #label>
                                    {{ translationsDefault.description }}
                                </template>
                                <VCFormTextarea
                                    :model-value="v.fields.description.$model.value ?? ''"
                                    rows="7"
                                    @update:model-value="(next: string) => { v.fields.description.$model.value = next; }"
                                />
                                <template #hint>
                                    {{ translationsClient.descriptionHint }}
                                </template>
                            </VCFormGroup>
                        </IFieldValidation>
                    </div>
                    <template v-if="!realmId && !isEditing">
                        <IFieldValidation
                            v-slot="{ value }"
                            :field="v.fields.realmId"
                        >
                            <VCFormGroup :validation="value">
                                <template #label>
                                    {{ translationsDefault.realm }}
                                </template>
                                <template #default>
                                    <AFormRealmPicker
                                        :value="v.fields.realmId.$model.value"
                                        @change="(input: string[]) => {
                                            v.fields.realmId.$model.value = input.length > 0 ? input[0] ?? '' : '';
                                        }"
                                    />
                                </template>
                            </VCFormGroup>
                        </IFieldValidation>
                    </template>
                    <!-- folders are realm bound, so the picker waits for a realm -->
                    <IFieldValidation
                        v-if="resolvedRealmId"
                        v-slot="{ value }"
                        :field="v.fields.pathId"
                    >
                        <VCFormGroup :validation="value">
                            <template #label>
                                {{ translationsDefault.path }}
                            </template>
                            <template #default>
                                <AFormPathPicker
                                    :key="resolvedRealmId"
                                    :value="v.fields.pathId.$model.value ?? ''"
                                    :query="pathQuery"
                                    @change="(input: string[]) => {
                                        v.fields.pathId.$model.value = input.length > 0 ? input[0] ?? null : null;
                                    }"
                                />
                            </template>
                            <template #hint>
                                {{ translationsApp.pathHint }}
                            </template>
                        </VCFormGroup>
                    </IFieldValidation>
                    <VCFormSwitchRow
                        v-model="v.fields.active.$model.value"
                        :label="translationsClient.isActive"
                        :hint="translationsHint.clientActiveHint"
                    />
                </slot>
            </VCFormSection>
            <VCFormSection
                v-else-if="key === 'authentication'"
                title-tag="h2"
                data-section="authentication"
                :title="translationsApp.formSectionAuthentication"
                :description="translationsApp.formSectionAuthenticationHint"
            >
                <slot
                    name="section-authentication"
                    :fields="v.fields"
                    :busy="isBusy"
                >
                    <IFieldValidation
                        v-slot="{ value }"
                        :field="v.fields.authMethod"
                    >
                        <VCFormGroup :validation="value">
                            <template #label>
                                {{ translationsClient.authMethod }}
                            </template>
                            <VCFormSelect
                                v-model="v.fields.authMethod.$model.value"
                                :disabled="isBusy"
                                :options="authMethodOptions"
                            />
                        </VCFormGroup>
                    </IFieldValidation>
                    <IFieldValidation
                        v-slot="{ value }"
                        :field="v.fields.tokenBindingMethod"
                    >
                        <VCFormGroup :validation="value">
                            <template #label>
                                {{ translationsClient.tokenBindingMethod }}
                            </template>
                            <VCFormSelect
                                v-model="v.fields.tokenBindingMethod.$model.value"
                                :disabled="isBusy"
                                :options="tokenBindingMethodOptions"
                            />
                        </VCFormGroup>
                    </IFieldValidation>
                    <div class="vc-form-section-full">
                        <template v-if="isTLSAuthentication && clientCertificateURI">
                            <VCFormGroup>
                                <template #label>
                                    {{ translationsClient.clientCertificateUri }}
                                </template>
                                <VCFormInput
                                    :model-value="clientCertificateURI"
                                    :disabled="true"
                                />
                                <template #hint>
                                    {{ translationsClient.clientCertificateUriHint }}
                                </template>
                            </VCFormGroup>
                        </template>
                    </div>
                    <div class="vc-form-section-full">
                        <IFieldValidation
                            v-if="isSecretAuthentication && isSecretEditable"
                            v-slot="{ value }"
                            :field="v.fields.secret"
                        >
                            <VCFormGroup :validation="value">
                                <template #label>
                                    {{ translationsDefault.secret }}
                                </template>
                                <ASecretInput
                                    :model-value="v.fields.secret.$model.value ?? ''"
                                    @update:model-value="(next: string) => { v.fields.secret.$model.value = next; }"
                                />
                            </VCFormGroup>
                        </IFieldValidation>
                    </div>
                    <div class="vc-form-section-full">
                        <template v-if="isSecretAuthentication && isSecretRotatable && data">
                            <VCFormGroup>
                                <template
                                    v-if="!isSecretEditable"
                                    #label
                                >
                                    {{ translationsDefault.secret }}
                                </template>
                                <AClientSecretRotate
                                    :entity="data"
                                    @updated="handleSecretRotated"
                                />
                                <template
                                    v-if="!isSecretEditable && !isSecretWithheld"
                                    #hint
                                >
                                    {{ translationsClient.secretHashedHint }}
                                </template>
                            </VCFormGroup>
                        </template>
                    </div>
                    <template v-if="isSecretAuthentication && !isEditing">
                        <VCFormSwitchRow
                            v-model="v.fields.secretHashed.$model.value"
                            :label="translationsClient.hashSecret"
                            :hint="translationsHint.clientHashSecretHint"
                        />
                    </template>
                    <div class="vc-form-section-full">
                        <IFieldValidation
                            v-slot="{ value }"
                            :field="v.fields.grantTypes"
                        >
                            <VCFormGroup :validation="value">
                                <template #label>
                                    {{ translationsDefault.grantTypes }}
                                </template>
                                <VCFormCheckboxGroup
                                    :model-value="grantTypeSelection"
                                    @update:model-value="setGrantTypes"
                                >
                                    <VCFormCheckbox
                                        v-for="grantType in grantTypeOptions"
                                        :key="grantType"
                                        :value="grantType"
                                        :label="true"
                                        :label-content="grantTypeLabels[grantType] ?? grantType"
                                    />
                                </VCFormCheckboxGroup>
                                <template #hint>
                                    {{ translationsClient.grantTypesHint }}
                                </template>
                            </VCFormGroup>
                        </IFieldValidation>
                    </div>
                </slot>
            </VCFormSection>
            <VCFormSection
                v-else-if="key === 'urls'"
                title-tag="h2"
                data-section="urls"
                :title="translationsApp.formSectionUrls"
                :description="translationsApp.formSectionUrlsHint"
            >
                <slot
                    name="section-urls"
                    :fields="v.fields"
                    :busy="isBusy"
                >
                    <AFormInputList
                        class="mb-3"
                        :names="redirectUris"
                        @changed="(value) => {
                            if (value.length === 0) {
                                v.fields.redirectUri.$model.value = '';
                                return;
                            }
                            v.fields.redirectUri.$model.value = value.join(',');
                        }"
                    >
                        <template #label>
                            {{ translationsDefault.redirectUris }}
                        </template>
                        <template #hint>
                            {{ translationsClient.redirectURIHint }}
                        </template>
                    </AFormInputList>
                    <AFormInputList
                        class="mb-3"
                        :names="postLogoutRedirectUris"
                        @changed="(value) => {
                            if (value.length === 0) {
                                v.fields.postLogoutRedirectUri.$model.value = null;
                                return;
                            }
                            v.fields.postLogoutRedirectUri.$model.value = value.join(',');
                        }"
                    >
                        <template #label>
                            {{ translationsDefault.postLogoutRedirectUris }}
                        </template>
                        <template #hint>
                            {{ translationsClient.postLogoutRedirectURIHint }}
                        </template>
                    </AFormInputList>
                    <IFieldValidation
                        v-slot="{ value }"
                        :field="v.fields.baseUrl"
                    >
                        <VCFormGroup :validation="value">
                            <template #label>
                                {{ translationsDefault.baseUrl }}
                            </template>
                            <VCFormInput
                                :model-value="v.fields.baseUrl.$model.value ?? ''"
                                @update:model-value="(next: string) => { v.fields.baseUrl.$model.value = next; }"
                            />
                            <template #hint>
                                {{ translationsClient.baseUrlHint }}
                            </template>
                        </VCFormGroup>
                    </IFieldValidation>
                    <IFieldValidation
                        v-slot="{ value }"
                        :field="v.fields.backchannelLogoutUri"
                    >
                        <VCFormGroup :validation="value">
                            <template #label>
                                {{ translationsDefault.backchannelLogoutUri }}
                            </template>
                            <VCFormInput
                                :model-value="v.fields.backchannelLogoutUri.$model.value ?? ''"
                                @update:model-value="(next: string) => { v.fields.backchannelLogoutUri.$model.value = next; }"
                            />
                            <template #hint>
                                {{ translationsClient.backchannelLogoutURIHint }}
                            </template>
                        </VCFormGroup>
                    </IFieldValidation>
                </slot>
            </VCFormSection>
            <VCFormSection
                v-else-if="key === 'access'"
                title-tag="h2"
                data-section="access"
                :title="translationsApp.formSectionAccess"
                :description="translationsApp.formSectionAccessHint"
            >
                <slot
                    name="section-access"
                    :fields="v.fields"
                    :busy="isBusy"
                >
                    <div class="vc-form-section-full">
                        <IFieldValidation
                            v-slot="{ value }"
                            :field="v.fields.accessPolicyId"
                        >
                            <VCFormGroup :validation="value">
                                <template #label>
                                    {{ translationsDefault.accessPolicy }}
                                </template>
                                <template #default>
                                    <AFormPolicyPicker
                                        :key="resolvedRealmId"
                                        :value="v.fields.accessPolicyId.$model.value"
                                        :query="policyQuery"
                                        @change="(input: string[]) => {
                                            v.fields.accessPolicyId.$model.value = input.length > 0 ? input[0] ?? null : null;
                                        }"
                                    />
                                </template>
                                <template #hint>
                                    {{ translationsClient.clientAccessPolicyHint }}
                                </template>
                            </VCFormGroup>
                        </IFieldValidation>
                    </div>
                </slot>
            </VCFormSection>
            <slot
                v-else-if="isCustom(key)"
                :name="`section-${key}`"
                :fields="v.fields"
                :busy="isBusy"
            />
        </template>
    </fieldset>
</template>
