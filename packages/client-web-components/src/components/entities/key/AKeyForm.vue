<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import {
    VCFormCheckbox,
    VCFormGroup,
    VCFormNumber,
    VCFormSection,
    VCFormSelect,
    VCFormTextarea,
} from '@vuecs/forms';
import { EntityType, KeyStatus, KeyValidator } from '@authup/core-kit';
import { JWKUse, JWTAlgorithm } from '@authup/specs';
import { ValidatorGroup, generateName } from '@authup/kit';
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
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    ref,
    useId,
    watch,
} from 'vue';
import type { Key } from '@authup/core-kit';
import type { FormOption } from '@vuecs/forms';
import {
    AFormSubmit,
    ANameInput,
    defineEntityManager,
    defineEntityVEmitOptions,
    useFormSectionOrder,
} from '../../utility/index.ts';
import { KEY_FORM_SECTIONS } from './constants.ts';
import { AFormRealmPicker } from '../realm/index.ts';
import { IFieldValidation } from '@ilingo/validup-vue';

export default defineComponent({
    components: {
        VCFormSection,
        ANameInput,
        AFormRealmPicker,
        AFormSubmit,
        VCFormCheckbox,
        VCFormGroup,
        VCFormNumber,
        VCFormSelect,
        VCFormTextarea,

        IFieldValidation,
    },
    props: {
        entity: { type: Object as PropType<Key> },
        realmId: {
            type: String,
            default: undefined,
        },
        /**
         * The sections to render, in order: a key of `KEY_FORM_SECTIONS`,
         * `submit` for the button, or a custom key with a `section-<key>`
         * slot. Hiding a section keeps its fields' validation, so hiding one
         * with a required field leaves the form unsubmittable. A replaced
         * Material section also receives `importEnabled` and
         * `setImportEnabled`: a create sends the given material only once
         * import is enabled, and generates it otherwise.
         */
        sections: {
            type: Array as PropType<string[]>,
            default: undefined,
        },
    },
    emits: defineEntityVEmitOptions<Key>(),
    setup(props, ctx) {
        const { order, isCustom } = useFormSectionOrder(() => props.sections, KEY_FORM_SECTIONS, ctx.slots);

        const busy = ref(false);
        const nameSeed = useId();
        const form = reactive({
            name: '',
            use: String(JWKUse.SIGNATURE),
            signatureAlgorithm: String(JWTAlgorithm.RS256),
            priority: 0,
            status: String(KeyStatus.ACTIVE),
            realmId: '',
            decryptionKey: '',
            encryptionKey: '',
            certificate: '',
        });

        const integerFormat: Intl.NumberFormatOptions = { maximumFractionDigits: 0, useGrouping: false };

        const translationsSection = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_MATERIAL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_MATERIAL_HINT },
        ]);

        const translationsClient = useTranslationsForNamespace(
            TranslatorTranslationNamespace.CLIENT,
            [
                { key: TranslatorTranslationClientKey.KEY_USE_SIGNATURE },
                { key: TranslatorTranslationClientKey.KEY_USE_ENCRYPTION },
                { key: TranslatorTranslationClientKey.KEY_IMPORT_MATERIAL },
                { key: TranslatorTranslationClientKey.KEY_MATERIAL_OCT },
                { key: TranslatorTranslationClientKey.KEY_MATERIAL_PRIVATE },
                { key: TranslatorTranslationClientKey.KEY_MATERIAL_PUBLIC },
            ],
        );

        const useOptions = computed<FormOption[]>(() => [
            { value: JWKUse.SIGNATURE, label: translationsClient.keyUseSignature },
            { value: JWKUse.ENCRYPTION, label: translationsClient.keyUseEncryption },
        ]);

        const algorithmOptions : FormOption[] = [
            JWTAlgorithm.RS256,
            JWTAlgorithm.RS384,
            JWTAlgorithm.RS512,
            JWTAlgorithm.ES256,
            JWTAlgorithm.ES384,
            JWTAlgorithm.ES512,
        ].map((value) => ({ value, label: value }));

        const statusOptions : FormOption[] = Object.values(KeyStatus)
            .map((value) => ({ value, label: value }));

        const manager = defineEntityManager({
            type: EntityType.KEY,
            setup: ctx,
            props,
            onFailed: (error) => showServerIssues(error),
        });

        const isEditing = useIsEditing(manager.data);

        const v = useValidup(
            new KeyValidator(),
            form as Partial<Key>,
            { group: computed(() => (isEditing.value ? ValidatorGroup.UPDATE : ValidatorGroup.CREATE)) },
        );
        const showServerIssues = useServerIssues(v);

        const store = injectStore();
        const storeRefs = storeToRefs(store);

        const realmLock = computed(() => {
            if (props.realmId) {
                return props.realmId;
            }

            if (!storeRefs.realmIsRoot.value) {
                return storeRefs.realmId.value;
            }

            return manager.data.value ?
                manager.data.value.realmId :
                null;
        });

        const updatedAt = useUpdatedAt(() => props.entity);

        const isEnc = computed(() => form.use === JWKUse.ENCRYPTION);

        const importEnabled = ref(false);

        function initForm() {
            assignFormProperties(form, manager.data.value, { fields: v.fields });

            if (props.realmId) {
                form.realmId = props.realmId;
            }

            if (form.name.length === 0) {
                form.name = generateName(nameSeed);
            }
        }

        watch(updatedAt, (val, oldVal) => {
            if (!val || val === oldVal) {
                return;
            }

            manager.data.value = props.entity;
            initForm();
        });

        initForm();

        // An open create form follows the realm it is given.
        watch(() => props.realmId, () => {
            if (!isEditing.value) {
                form.realmId = realmLock.value ?? '';
            }
        });

        const submit = async () => {
            if (busy.value || v.$invalid.value) {
                return;
            }

            if (!isEditing.value) {
                if (!importEnabled.value) {
                    form.decryptionKey = '';
                    form.encryptionKey = '';
                    form.certificate = '';
                }

                if (isEnc.value) {
                    form.signatureAlgorithm = '';
                    form.encryptionKey = '';
                    form.certificate = '';
                }
            }

            const creating = !isEditing.value;

            busy.value = true;

            try {
                // string-enum form sentinels ('' = unset) widen the fields beyond
                // the entity's literal unions — narrow for the manager call.
                await manager.createOrUpdate({ ...form } as Partial<Key>);

                // the record keeps the realm it was created in, whatever the form
                // followed meanwhile
                if (creating && manager.data.value) {
                    form.realmId = manager.data.value.realmId ?? '';
                }
            } finally {
                busy.value = false;
            }
        };

        const updateCertificate = (value: string) => {
            if (v.fields.certificate) {
                v.fields.certificate.$model.value = value;
            }
        };

        const translationsDefault = useTranslations(
            [
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.NAME,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.USE,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.STATUS,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.PRIORITY,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.SIGNATURE_ALGORITHM,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.CERTIFICATE,
                },
                {
                    namespace: TranslatorTranslationNamespace.ENTITY,
                    key: TranslatorTranslationEntityKey.REALM,
                    count: 1,
                },
            ],
        );

        return {
            isCustom,
            order,
            integerFormat,
            // a cleared field stores 0; unparsable text keeps the previous value
            setPriority: (value: number | null | undefined) => {
                v.fields.priority.$model.value = value ?? 0;
            },
            translationsSection,
            busy,
            v,
            isEditing,
            isEnc,
            importEnabled,
            // the Material slot's switch to importing: without it a create generates the material
            setImportEnabled: (value: boolean) => {
                importEnabled.value = value;
            },
            realmLock,
            useOptions,
            algorithmOptions,
            statusOptions,
            translationsDefault,
            translationsClient,
            submit,
            updateCertificate,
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
            <template
                v-for="key in order()"
                :key="key"
            >
                <AFormSubmit
                    v-if="key === 'submit'"
                    data-section="submit"
                    :is-busy="busy"
                    :is-editing="isEditing"
                    :is-invalid="v.$invalid.value"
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
                        :fields="v.fields"
                        :busy="busy"
                    >
                        <template v-if="!isEditing">
                            <IFieldValidation
                                v-slot="{ value }"
                                :field="v.fields.use"
                            >
                                <VCFormGroup :validation="value">
                                    <template #label>
                                        {{ translationsDefault.use }}
                                    </template>
                                    <VCFormSelect
                                        v-model="v.fields.use.$model.value"
                                        :disabled="busy"
                                        :options="useOptions"
                                    />
                                </VCFormGroup>
                            </IFieldValidation>
                        </template>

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
                                />
                            </VCFormGroup>
                        </IFieldValidation>

                        <template v-if="!isEditing && !isEnc">
                            <IFieldValidation
                                v-slot="{ value }"
                                :field="v.fields.signatureAlgorithm"
                            >
                                <VCFormGroup :validation="value">
                                    <template #label>
                                        {{ translationsDefault.signatureAlgorithm }}
                                    </template>
                                    <VCFormSelect
                                        v-model="v.fields.signatureAlgorithm.$model.value"
                                        :disabled="busy"
                                        :options="algorithmOptions"
                                    />
                                </VCFormGroup>
                            </IFieldValidation>
                        </template>

                        <template v-if="isEditing">
                            <IFieldValidation
                                v-slot="{ value }"
                                :field="v.fields.status"
                            >
                                <VCFormGroup :validation="value">
                                    <template #label>
                                        {{ translationsDefault.status }}
                                    </template>
                                    <VCFormSelect
                                        v-model="v.fields.status.$model.value"
                                        :disabled="busy"
                                        :options="statusOptions"
                                    />
                                </VCFormGroup>
                            </IFieldValidation>

                            <IFieldValidation
                                v-slot="{ value }"
                                :field="v.fields.priority"
                            >
                                <VCFormGroup :validation="value">
                                    <template #label>
                                        {{ translationsDefault.priority }}
                                    </template>
                                    <VCFormNumber
                                        :model-value="v.fields.priority.$model.value ?? 0"
                                        :min="0"
                                        :step="1"
                                        :format-options="integerFormat"
                                        keep-value-on-unparsable-input
                                        @update:model-value="setPriority"
                                    />
                                </VCFormGroup>
                            </IFieldValidation>
                        </template>
                        <template v-if="!isEditing && !realmLock">
                            <IFieldValidation
                                v-slot="{ value }"
                                :field="v.fields.realmId"
                            >
                                <VCFormGroup :validation="value">
                                    <template #label>
                                        {{ translationsDefault.realm }}
                                    </template>
                                    <AFormRealmPicker
                                        :value="v.fields.realmId.$model.value"
                                        @change="(input: string[]) => {
                                            v.fields.realmId.$model.value = input.length > 0 ? input[0] ?? '' : '';
                                        }"
                                    />
                                </VCFormGroup>
                            </IFieldValidation>
                        </template>
                    </slot>
                </VCFormSection>
                <VCFormSection
                    v-else-if="key === 'material' && !isEditing"
                    title-tag="h2"
                    data-section="material"
                    :title="translationsSection.formSectionMaterial"
                    :description="translationsSection.formSectionMaterialHint"
                >
                    <slot
                        name="section-material"
                        :fields="v.fields"
                        :busy="busy"
                        :import-enabled="importEnabled"
                        :set-import-enabled="setImportEnabled"
                    >
                        <div class="vc-form-section-full">
                            <VCFormGroup>
                                <VCFormCheckbox
                                    v-model="importEnabled"
                                    label
                                    :label-content="translationsClient.keyImportMaterial"
                                />
                            </VCFormGroup>

                            <template v-if="importEnabled">
                                <IFieldValidation
                                    v-slot="{ value }"
                                    :field="v.fields.decryptionKey"
                                >
                                    <VCFormGroup :validation="value">
                                        <template #label>
                                            {{ isEnc ? translationsClient.keyMaterialOct : translationsClient.keyMaterialPrivate }}
                                        </template>
                                        <VCFormTextarea
                                            :model-value="v.fields.decryptionKey.$model.value ?? ''"
                                            :rows="5"
                                            @update:model-value="(next: string) => { v.fields.decryptionKey.$model.value = next; }"
                                        />
                                    </VCFormGroup>
                                </IFieldValidation>

                                <template v-if="!isEnc">
                                    <IFieldValidation
                                        v-slot="{ value }"
                                        :field="v.fields.encryptionKey"
                                    >
                                        <VCFormGroup :validation="value">
                                            <template #label>
                                                {{ translationsClient.keyMaterialPublic }}
                                            </template>
                                            <VCFormTextarea
                                                :model-value="v.fields.encryptionKey.$model.value ?? ''"
                                                :rows="5"
                                                @update:model-value="(next: string) => { v.fields.encryptionKey.$model.value = next; }"
                                            />
                                        </VCFormGroup>
                                    </IFieldValidation>

                                    <IFieldValidation
                                        v-if="v.fields.certificate"
                                        v-slot="{ value }"
                                        :field="v.fields.certificate"
                                    >
                                        <VCFormGroup :validation="value">
                                            <template #label>
                                                {{ translationsDefault.certificate }}
                                            </template>
                                            <VCFormTextarea
                                                :model-value="v.fields.certificate.$model.value ?? ''"
                                                :rows="8"
                                                @update:model-value="updateCertificate"
                                            />
                                        </VCFormGroup>
                                    </IFieldValidation>
                                </template>
                            </template>
                        </div>
                    </slot>
                </VCFormSection>
                <slot
                    v-else-if="isCustom(key)"
                    :name="`section-${key}`"
                    :fields="v.fields"
                    :busy="busy"
                />
            </template>
        </fieldset>
    </form>
</template>
