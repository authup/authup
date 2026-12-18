<!--
  - Copyright (c) 2022-2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { EntityType, RoleValidator } from '@authup/core-kit';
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
    ref,
    useId,
    watch,
} from 'vue';
import type { Role } from '@authup/core-kit';
import {
    VCFormGroup,
    VCFormInput,
    VCFormSection,
    VCFormTextarea,
} from '@vuecs/forms';
import {
    AAttributesEditor,
    AFormSubmit,
    ANameInput,
    defineEntityManager,
    defineEntityVEmitOptions,
    useStoredAttributes,
} from '../../utility/index.ts';
import type { AttributesEditorChange } from '../../utility/index.ts';
import { AFormPathField } from '../path/index.ts';
import { AFormRealmPicker } from '../realm/index.ts';
import { IFieldValidation } from '@ilingo/validup-vue';

export default defineComponent({
    components: {
        AAttributesEditor,
        VCFormSection,
        ANameInput,
        AFormPathField,
        AFormRealmPicker,
        AFormSubmit,
        VCFormGroup,
        VCFormInput,
        VCFormTextarea,

        IFieldValidation,
    },
    props: {
        entity: {
            type: Object as PropType<Role>,
            default: undefined,
        },
        realmId: {
            type: String,
            default: undefined,
        },
    },
    emits: defineEntityVEmitOptions<Role>(),
    setup(props, ctx) {
        const nameSeed = useId();
        const form = reactive({
            name: '',
            displayName: '',
            description: '',
            pathId: null as string | null,
            realmId: '',
        });

        const manager = defineEntityManager({
            type: EntityType.ROLE,
            setup: ctx,
            props,
            onFailed: (error) => showServerIssues(error),
        });

        const isEditing = useIsEditing(manager.data);

        // Shared `RoleValidator` from `@authup/core-kit` — same instance
        // the server-core provisioning service runs. `group` is reactive
        // so the validator switches between `CREATE` (strict) and
        // `UPDATE` (every field optional) when the form flips between
        // create and edit modes.
        const v = useValidup(
            new RoleValidator(),
            form,
            { group: computed(() => (isEditing.value ? ValidatorGroup.UPDATE : ValidatorGroup.CREATE)) },
        );
        const showServerIssues = useServerIssues(v);

        const attributes = ref<AttributesEditorChange>({ patch: {}, valid: true });
        const onAttributesChange = (next: AttributesEditorChange) => {
            attributes.value = next;
        };

        const isInvalid = computed(() => v.$invalid.value || !attributes.value.valid);
        const storedAttributes = useStoredAttributes(manager.data);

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

        // An existing record keeps its realm, whatever the form carries.
        const pathRealmId = computed(() => (isEditing.value ? manager.data.value?.realmId : form.realmId) || null);

        const updatedAt = useUpdatedAt(() => props.entity);

        function initForm() {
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

        // A folder does not outlive the realm it was picked in.
        watch(() => form.realmId, () => {
            if (!isEditing.value) {
                form.pathId = null;
            }
        });

        const submit = async () => {
            if (isInvalid.value) {
                return;
            }

            const creating = !isEditing.value;
            const hasAttributes = Object.keys(attributes.value.patch).length > 0;

            await manager.createOrUpdate({
                ...form,
                realmId: form.realmId || null,
                ...(hasAttributes ? { attributes: attributes.value.patch } : {}),
            });

            // the record keeps the realm it was created in, whatever the form
            // followed meanwhile
            if (!creating || !manager.data.value) {
                return;
            }

            form.realmId = manager.data.value.realmId ?? '';
            form.pathId = manager.data.value.pathId ?? null;
        };

        const translationsSection = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_ATTRIBUTES },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_ATTRIBUTES_HINT },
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
            isInvalid,
            storedAttributes,
            onAttributesChange,
            busy: manager.busy,
            v,
            isEditing,
            pathRealmId,
            realmLock,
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
                        <ANameInput v-model="v.fields.name.$model.value" />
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
                                :rows="6"
                                @update:model-value="(next: string) => { v.fields.description.$model.value = next; }"
                            />
                        </VCFormGroup>
                    </IFieldValidation>
                </div>

                <template v-if="!realmLock && !isEditing">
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

                <AFormPathField
                    :field="v.fields.pathId"
                    :realm-id="pathRealmId"
                    @change="(pathId: string | null) => { v.fields.pathId.$model.value = pathId; }"
                />
            </VCFormSection>
            <VCFormSection
                title-tag="h2"
                data-section="attributes"
                :title="translationsSection.formSectionAttributes"
                :description="translationsSection.formSectionAttributesHint"
            >
                <div class="vc-form-section-full">
                    <AAttributesEditor
                        :value="storedAttributes"
                        :disabled="busy"
                        @change="onAttributesChange"
                    />
                </div>
            </VCFormSection>
            <AFormSubmit
                :is-busy="busy"
                :is-editing="isEditing"
                :is-invalid="isInvalid"
                @submit="submit"
            />
        </fieldset>
    </form>
</template>
