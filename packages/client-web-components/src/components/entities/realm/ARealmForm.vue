<!--
  - Copyright (c) 2022-2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { ValidatorGroup, generateName } from '@authup/kit';
import { useValidup } from '@validup/vue';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { useIsEditing, useTranslations, useUpdatedAt  } from '@authup/client-web-kit';
import { assignFormProperties } from '../../../core/index.ts';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    useId,
    watch,
} from 'vue';
import type { Realm } from '@authup/core-kit';
import { EntityType, REALM_MASTER_NAME, RealmValidator } from '@authup/core-kit';
import {
    VCFormGroup,
    VCFormInput,
    VCFormSection,
    VCFormTextarea,
} from '@vuecs/forms';
import { IFieldValidation } from '@ilingo/validup-vue';
import {
    AFormSubmit,
    ANameInput,
    defineEntityManager,
    defineEntityVEmitOptions,
} from '../../utility/index.ts';

export default defineComponent({
    components: {
        VCFormSection,
        AFormSubmit,
        ANameInput,
        VCFormGroup,
        VCFormInput,
        VCFormTextarea,

        IFieldValidation,
    },
    props: {
        entity: {
            type: Object as PropType<Realm>,
            required: false,
            default: undefined,
        },
    },
    emits: defineEntityVEmitOptions<Realm>(),
    setup(props, ctx) {
        const nameSeed = useId();
        const form = reactive({
            name: '',
            displayName: '',
            description: '',
        });

        const manager = defineEntityManager({
            type: EntityType.REALM,
            setup: ctx,
            props,
        });

        const isEditing = useIsEditing(manager.data);

        const v = useValidup(
            new RealmValidator(),
            form,
            { group: computed(() => (isEditing.value ? ValidatorGroup.UPDATE : ValidatorGroup.CREATE)) },
        );

        const updatedAt = useUpdatedAt(() => props.entity);
        const isMaster = computed(() => manager.data.value &&
            manager.data.value.name === REALM_MASTER_NAME);

        function initForm() {
            assignFormProperties(form, manager.data.value, { fields: v.fields });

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

        const submit = async () => {
            if (v.$invalid.value) {
                return;
            }

            await manager.createOrUpdate(form);
        };

        const translationsSection = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL_HINT },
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
            ],
        );

        return {
            translationsSection,
            busy: manager.busy,
            v,
            isEditing,
            isMaster,
            translationsDefault,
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
            <VCFormSection
                title-tag="h2"
                :title="translationsSection.formSectionGeneral"
                :description="translationsSection.formSectionGeneralHint"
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
                            :disabled="isMaster"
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
            </VCFormSection>
            <AFormSubmit
                :is-busy="busy"
                :is-editing="isEditing"
                :is-invalid="v.$invalid.value"
                @submit="submit"
            />
        </fieldset>
    </form>
</template>
