<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { TrustAnchor } from '@authup/core-kit';
import { EntityType, TrustAnchorValidator } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { ValidatorGroup, generateName } from '@authup/kit';
import { IFieldValidation } from '@ilingo/validup-vue';
import { useValidup } from '@validup/vue';
import {
    VCFormGroup,
    VCFormSection,
    VCFormSwitchRow,
    VCFormTextarea,
} from '@vuecs/forms';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    ref,
    useId,
    watch,
} from 'vue';
import {
    injectStore,
    storeToRefs,
    useIsEditing,
    useTranslations,
    useUpdatedAt,
} from '@authup/client-web-kit';
import { assignFormProperties, useServerIssues } from '../../../core/index.ts';
import {
    AFormSubmit,
    ANameInput,
    defineEntityManager,
    defineEntityVEmitOptions,
    useFormSectionOrder,
} from '../../utility/index.ts';
import { AFormRealmPicker } from '../realm/index.ts';
import { TRUST_ANCHOR_FORM_SECTIONS } from './constants.ts';

export default defineComponent({
    components: {
        VCFormSwitchRow,
        VCFormSection,
        AFormSubmit,
        ANameInput,
        AFormRealmPicker,
        IFieldValidation,
        VCFormGroup,
        VCFormTextarea,
    },
    props: {
        entity: { type: Object as PropType<TrustAnchor> },
        realmId: {
            type: String,
            default: undefined,
        },
        /**
         * The sections to render, in order: a key of `TRUST_ANCHOR_FORM_SECTIONS`,
         * `submit` for the button, or a custom key with a `section-<key>`
         * slot. Hiding a section keeps its fields' validation, so hiding one
         * with a required field leaves the form unsubmittable.
         */
        sections: {
            type: Array as PropType<string[]>,
            default: undefined,
        },
    },
    emits: defineEntityVEmitOptions<TrustAnchor>(),
    setup(props, ctx) {
        const { order, isCustom } = useFormSectionOrder(() => props.sections, TRUST_ANCHOR_FORM_SECTIONS, ctx.slots);

        const busy = ref(false);
        const nameSeed = useId();
        const form = reactive({
            name: '',
            certificate: '',
            enabled: true,
            realmId: '',
        });

        const manager = defineEntityManager({
            type: EntityType.TRUST_ANCHOR,
            setup: ctx,
            props,
            onFailed: (error) => showServerIssues(error),
        });

        const isEditing = useIsEditing(manager.data);
        const v = useValidup(
            new TrustAnchorValidator(),
            form as Partial<TrustAnchor>,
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

            return manager.data.value ? manager.data.value.realmId : null;
        });

        const updatedAt = useUpdatedAt(() => props.entity);

        function initForm() {
            assignFormProperties(form, manager.data.value, { fields: v.fields });

            if (props.realmId) {
                form.realmId = props.realmId;
            }

            if (form.name.length === 0) {
                form.name = generateName(nameSeed);
            }
        }

        watch(updatedAt, (value, oldValue) => {
            if (!value || value === oldValue) {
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

            busy.value = true;

            try {
                if (isEditing.value) {
                    await manager.createOrUpdate({
                        name: form.name,
                        enabled: form.enabled,
                    });

                    return;
                }

                await manager.createOrUpdate(form as Partial<TrustAnchor>);
            } finally {
                busy.value = false;
            }
        };

        const translationsSection = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_CERTIFICATE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_CERTIFICATE_HINT },
        ]);

        const translationsHint = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.TRUST_ANCHOR_ENABLED_HINT },
        ]);

        const translationsDefault = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.NAME,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.CERTIFICATE,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.ENABLED,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.REALM,
                count: 1,
            },
        ]);

        return {
            isCustom,
            order,
            translationsHint,
            translationsSection,
            busy,
            isEditing,
            realmLock,
            submit,
            translationsDefault,
            v,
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
                        <IFieldValidation
                            v-slot="{ value }"
                            :field="v.fields.name"
                        >
                            <VCFormGroup :validation="value">
                                <template #label>
                                    {{ translationsDefault.name }}
                                </template>
                                <ANameInput v-model="v.fields.name.$model.value" />
                            </VCFormGroup>
                        </IFieldValidation>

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

                        <VCFormSwitchRow
                            v-model="v.fields.enabled.$model.value"
                            :label="translationsDefault.enabled"
                            :hint="translationsHint.trustAnchorEnabledHint"
                        />
                    </slot>
                </VCFormSection>
                <VCFormSection
                    v-else-if="key === 'certificate' && !isEditing"
                    title-tag="h2"
                    data-section="certificate"
                    :title="translationsSection.formSectionCertificate"
                    :description="translationsSection.formSectionCertificateHint"
                >
                    <slot
                        name="section-certificate"
                        :fields="v.fields"
                        :busy="busy"
                    >
                        <IFieldValidation
                            v-slot="{ value }"
                            :field="v.fields.certificate"
                        >
                            <VCFormGroup
                                :validation="value"
                                class="vc-form-section-full"
                            >
                                <template #label>
                                    {{ translationsDefault.certificate }}
                                </template>
                                <VCFormTextarea
                                    :model-value="v.fields.certificate.$model.value"
                                    :rows="12"
                                    @update:model-value="(next: string) => { v.fields.certificate.$model.value = next; }"
                                />
                            </VCFormGroup>
                        </IFieldValidation>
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
