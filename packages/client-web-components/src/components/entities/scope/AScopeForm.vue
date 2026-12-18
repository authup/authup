<!--
  - Copyright (c) 2022-2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { EntityType, ScopeValidator } from '@authup/core-kit';
import { ValidatorGroup, generateName } from '@authup/kit';
import { useValidup } from '@validup/vue';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectStore,
    storeToRefs,
    useIsEditing,
    useTranslations,
    useUpdatedAt,
} from '@authup/client-web-kit';
import { assignFormProperties, useServerIssues } from '../../../core/index.ts';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    useId,
    watch,
} from 'vue';
import type { Scope } from '@authup/core-kit';
import {
    VCFormGroup,
    VCFormInput,
    VCFormSection,
    VCFormTextarea,
} from '@vuecs/forms';
import {
    AFormSubmit,
    ANameInput,
    defineEntityManager,
    defineEntityVEmitOptions,
} from '../../utility/index.ts';
import { AFormRealmPicker } from '../realm/index.ts';
import { IFieldValidation } from '@ilingo/validup-vue';

export default defineComponent({
    components: {
        VCFormSection,
        ANameInput,
        AFormRealmPicker,
        AFormSubmit,
        VCFormGroup,
        VCFormInput,
        VCFormTextarea,

        IFieldValidation,
    },
    props: {
        name: {
            type: String,
            default: undefined,
        },
        entity: { type: Object as PropType<Scope> },
        realmId: {
            type: String,
            default: undefined,
        },
    },
    emits: defineEntityVEmitOptions<Scope>(),
    setup(props, ctx) {
        const nameSeed = useId();
        const form = reactive({
            name: '',
            displayName: '',
            description: '',
            realmId: '',
        });

        const manager = defineEntityManager({
            type: EntityType.SCOPE,
            setup: ctx,
            props,
            onFailed: (error) => showServerIssues(error),
        });

        const isEditing = useIsEditing(manager.data);

        const v = useValidup(
            new ScopeValidator(),
            form,
            { group: computed(() => (isEditing.value ? ValidatorGroup.UPDATE : ValidatorGroup.CREATE)) },
        );
        const showServerIssues = useServerIssues(v);

        const store = injectStore();
        const storeRefs = storeToRefs(store);

        const realmLock = computed(() => {
            // realm-management context passed by the page wins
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

        const isNameFixed = computed<boolean>(() => {
            if (!!props.name && props.name.length > 0) {
                return true;
            }

            return !!(manager.data.value && manager.data.value.builtIn);
        });

        function initForm() {
            if (props.name) {
                form.name = props.name;
            }

            assignFormProperties(form, manager.data.value, { fields: v.fields });

            // locked-realm prop wins over any realmId pulled from the entity
            if (props.realmId) {
                form.realmId = props.realmId;
            }

            // no value on create would mean a global row, so a realm-bound
            // actor's realm is sent explicitly
            if (!isEditing.value && !form.realmId && realmLock.value) {
                form.realmId = realmLock.value;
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
            if (v.$invalid.value) {
                return;
            }

            const creating = !isEditing.value;

            await manager.createOrUpdate({
                ...form,
                realmId: form.realmId || null,
            });

            // the record keeps the realm it was created in, whatever the form
            // followed meanwhile
            if (creating && manager.data.value) {
                form.realmId = manager.data.value.realmId ?? '';
            }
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
            realmLock,
            isNameFixed,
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
                            :disabled="isNameFixed"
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
                                :rows="7"
                                @update:model-value="(next: string) => { v.fields.description.$model.value = next; }"
                            />
                        </VCFormGroup>
                    </IFieldValidation>
                </div>

                <template v-if="!realmLock && !isNameFixed && !isEditing">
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
