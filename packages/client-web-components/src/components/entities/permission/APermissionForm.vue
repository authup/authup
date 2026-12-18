<!--
  - Copyright (c) 2022-2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import {
    VCFormGroup,
    VCFormInput,
    VCFormSection,
    VCFormSelect,
    VCFormTextarea,
} from '@vuecs/forms';
import type { Permission } from '@authup/core-kit';
import { EntityType, PermissionValidator } from '@authup/core-kit';
import { DecisionStrategy, ValidatorGroup, generateName } from '@authup/kit';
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
import type { FormOption } from '@vuecs/forms';
import {
    AFormSubmit,
    ANameInput,
    defineEntityManager,
    defineEntityVEmitOptions,
    useFormSectionOrder,
} from '../../utility/index.ts';
import { AFormPathField } from '../path/index.ts';
import { AFormRealmPicker } from '../realm/index.ts';
import { PERMISSION_FORM_SECTIONS } from './constants.ts';
import { VCAlert } from '@vuecs/elements';
import { IFieldValidation } from '@ilingo/validup-vue';

export default defineComponent({
    components: {
        VCFormSection,
        ANameInput,
        AFormPathField,
        AFormRealmPicker,
        AFormSubmit,
        VCFormGroup,
        VCFormInput,
        VCFormSelect,
        VCFormTextarea,
        VCAlert,

        IFieldValidation,
    },
    props: {
        entity: { type: Object as PropType<Permission> },
        /**
         * The sections to render, in order: a key of `PERMISSION_FORM_SECTIONS`,
         * `submit` for the button, or a custom key with a `section-<key>`
         * slot. Hiding a section keeps its fields' validation, so hiding one
         * with a required field leaves the form unsubmittable.
         */
        sections: {
            type: Array as PropType<string[]>,
            default: undefined,
        },
    },
    emits: defineEntityVEmitOptions<Permission>(),
    setup(props, ctx) {
        const { order, isCustom } = useFormSectionOrder(() => props.sections, PERMISSION_FORM_SECTIONS, ctx.slots);

        const busy = ref(false);
        const nameSeed = useId();

        const form = reactive({
            name: '',
            displayName: '',
            description: '',
            decisionStrategy: '',
            pathId: null as string | null,
            realmId: '',
        });

        const decisionStrategyOptions: FormOption[] = Object.values(DecisionStrategy)
            .map((value) => ({ label: value, value }));

        const manager = defineEntityManager({
            type: EntityType.PERMISSION,
            setup: ctx,
            props,
            onFailed: (error) => showServerIssues(error),
        });

        const isEditing = useIsEditing(manager.data);

        // `decisionStrategy: ''` is the form's "no selection" sentinel
        // (submitted as `null`); excess-property checks reject it against the
        // entity's DecisionStrategy union, so we narrow to Partial<Permission>.
        const v = useValidup(
            new PermissionValidator(),
            form as Partial<Permission>,
            { group: computed(() => (isEditing.value ? ValidatorGroup.UPDATE : ValidatorGroup.CREATE)) },
        );
        const showServerIssues = useServerIssues(v);

        const store = injectStore();
        const storeRefs = storeToRefs(store);

        const realmId = computed(() => {
            if (!storeRefs.realmIsRoot.value) {
                return storeRefs.realmId.value;
            }

            return manager.data.value ?
                manager.data.value.realmId :
                null;
        });

        // An existing record keeps its realm, whatever the form carries.
        const pathRealmId = computed(() => (isEditing.value ? manager.data.value?.realmId : form.realmId) || null);

        const updatedAt = useUpdatedAt(() => props.entity);
        const isBuiltIn = computed(() => !!(manager.data.value && manager.data.value.builtIn));

        function initForm() {
            assignFormProperties(form, manager.data.value, { fields: v.fields });

            if (form.name.length === 0) {
                form.name = generateName(nameSeed);
            }

            if (realmId.value) {
                form.realmId = realmId.value;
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

        // A folder does not outlive the realm it was picked in.
        watch(() => form.realmId, () => {
            if (!isEditing.value) {
                form.pathId = null;
            }
        });

        const submit = async () => {
            if (busy.value || v.$invalid.value) {
                return;
            }

            busy.value = true;

            try {
                const data: Record<string, unknown> = {
                    ...form,
                    decisionStrategy: form.decisionStrategy || null,
                    realmId: form.realmId || null,
                };

                await manager.createOrUpdate(data);
            } finally {
                busy.value = false;
            }
        };

        const translationsSection = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_EVALUATION },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_EVALUATION_HINT },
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
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.DECISION_STRATEGY,
                },
                {
                    namespace: TranslatorTranslationNamespace.ENTITY,
                    key: TranslatorTranslationEntityKey.REALM,
                    count: 1,
                },
            ],
        );

        const translationsClient = useTranslationsForNamespace(
            TranslatorTranslationNamespace.CLIENT,
            [
                { key: TranslatorTranslationClientKey.OPTION_NONE_UNANIMOUS },
                { key: TranslatorTranslationClientKey.DECISION_STRATEGY_HINT_AFFIRMATIVE },
                { key: TranslatorTranslationClientKey.DECISION_STRATEGY_HINT_CONSENSUS },
                { key: TranslatorTranslationClientKey.DECISION_STRATEGY_HINT_UNANIMOUS },
                { key: TranslatorTranslationClientKey.DECISION_STRATEGY_HINT_DEFAULT },
            ],
        );

        const decisionStrategyHintComputed = computed(() => {
            switch (form.decisionStrategy) {
                case DecisionStrategy.AFFIRMATIVE:
                    return translationsClient.decisionStrategyHintAffirmative;
                case DecisionStrategy.CONSENSUS:
                    return translationsClient.decisionStrategyHintConsensus;
                case DecisionStrategy.UNANIMOUS:
                    return translationsClient.decisionStrategyHintUnanimous;
                default:
                    return translationsClient.decisionStrategyHintDefault;
            }
        });

        return {
            isCustom,
            order,
            translationsSection,
            busy,
            v,
            isEditing,
            isBuiltIn,
            pathRealmId,
            realmId,
            decisionStrategyOptions,
            decisionStrategyHint: decisionStrategyHintComputed,
            translationsDefault,
            translationsClient,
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
                                <ANameInput
                                    v-model="v.fields.name.$model.value"
                                    :disabled="isBuiltIn"
                                />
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
                                        :rows="4"
                                        @update:model-value="(next: string) => { v.fields.description.$model.value = next; }"
                                    />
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
                                    <AFormRealmPicker
                                        :value="v.fields.realmId.$model.value"
                                        :multiple="false"
                                        @change="(input: string[]) => {
                                            v.fields.realmId.$model.value = input.length > 0 ? input[0] ?? '' : '';
                                        }"
                                    />
                                </VCFormGroup>
                            </IFieldValidation>
                        </template>

                        <AFormPathField
                            :field="v.fields.pathId"
                            :realm-id="pathRealmId"
                            @change="(pathId: string | null) => { v.fields.pathId.$model.value = pathId; }"
                        />
                    </slot>
                </VCFormSection>
                <VCFormSection
                    v-else-if="key === 'evaluation'"
                    title-tag="h2"
                    data-section="evaluation"
                    :title="translationsSection.formSectionEvaluation"
                    :description="translationsSection.formSectionEvaluationHint"
                >
                    <slot
                        name="section-evaluation"
                        :fields="v.fields"
                        :busy="busy"
                    >
                        <IFieldValidation
                            v-slot="{ value }"
                            :field="v.fields.decisionStrategy"
                        >
                            <VCFormGroup :validation="value">
                                <template #label>
                                    {{ translationsDefault.decisionStrategy }}
                                </template>
                                <VCFormSelect
                                    v-model="v.fields.decisionStrategy.$model.value"
                                    :disabled="busy"
                                    :options="decisionStrategyOptions"
                                    :placeholder="translationsClient.optionNoneUnanimous"
                                />
                                <VCAlert
                                    color="info"
                                    variant="soft"
                                    size="sm"
                                    class="mt-1 mb-0"
                                >
                                    {{ decisionStrategyHint }}
                                </VCAlert>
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
