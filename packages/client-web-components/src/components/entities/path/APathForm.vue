<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { Path } from '@authup/core-kit';
import { EntityType, PathValidator } from '@authup/core-kit';
import { ValidatorGroup } from '@authup/kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    and,
    defineQuery,
    inArray,
    not,
} from '@rapiq/core';
import { useValidup } from '@validup/vue';
import { IFieldValidation } from '@ilingo/validup-vue';
import {
    VCFormGroup,
    VCFormInput,
    VCFormSection,
    VCFormTextarea,
} from '@vuecs/forms';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    ref,
    watch,
} from 'vue';
import {
    buildPathScopeCondition,
    injectStore,
    storeToRefs,
    useIsEditing,
    useTranslations,
    useTranslationsForNamespace,
    useUpdatedAt,
} from '@authup/client-web-kit';
import { assignFormProperties, useServerIssues } from '../../../core/index.ts';
import {
    AFormSubmit,
    ANameInput,
    defineEntityManager,
    defineEntityVEmitOptions,
} from '../../utility/index.ts';
import { AFormRealmPicker } from '../realm/index.ts';
import { AFormPathPicker } from './AFormPathPicker.ts';

export default defineComponent({
    components: {
        VCFormSection,
        AFormSubmit,
        ANameInput,
        AFormPathPicker,
        AFormRealmPicker,
        VCFormGroup,
        VCFormInput,
        VCFormTextarea,

        IFieldValidation,
    },
    props: {
        entity: { type: Object as PropType<Path> },
        realmId: {
            type: String,
            default: undefined,
        },
    },
    emits: defineEntityVEmitOptions<Path>(),
    setup(props, ctx) {
        const busy = ref(false);
        const form = reactive({
            name: '',
            parentId: null as string | null,
            displayName: '',
            description: '',
            realmId: '',
        });

        const manager = defineEntityManager({
            type: EntityType.PATH,
            setup: ctx,
            props,
            onFailed: (error) => showServerIssues(error),
        });

        const isEditing = useIsEditing(manager.data);

        const v = useValidup(
            new PathValidator(),
            form as Partial<Path>,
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

        // An existing folder keeps its realm, whatever the form carries.
        const parentRealmId = computed(() => (isEditing.value ? manager.data.value?.realmId : form.realmId) || null);

        // A folder and its parent share the realm value, so the parent may
        // only be picked from that one tree: the realm's or the global one. An
        // existing folder can hang under neither itself nor its own subtree,
        // so neither is offered: a row the server would refuse must not be
        // selectable at all (#3632).
        const parentQuery = computed(() => {
            const realm = inArray('realmId', [parentRealmId.value]);
            const self = manager.data.value;

            return defineQuery<Path>({
                filters: self ?
                    and(realm, not(buildPathScopeCondition(self.path))) :
                    realm,
            });
        });

        const updatedAt = useUpdatedAt(() => props.entity);

        function initForm() {
            assignFormProperties(form, manager.data.value, { fields: v.fields });

            // no value on create would mean a global folder, so the realm of a
            // realm-bound actor is sent explicitly
            if (!isEditing.value && realmLock.value) {
                form.realmId = realmLock.value;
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

        // A parent does not outlive the realm it was picked in.
        watch(() => form.realmId, () => {
            if (!isEditing.value) {
                form.parentId = null;
            }
        });

        // A folder can not be its own parent, and the picker lists the whole
        // tree, so the record itself is dropped here rather than
        // filtered out of the query.
        const setParent = (input: string[]) => {
            const next = input.length > 0 ? input[0] ?? null : null;

            if (
                next &&
                manager.data.value &&
                next === manager.data.value.id
            ) {
                return;
            }

            v.fields.parentId.$model.value = next;
        };

        const submit = async () => {
            if (busy.value || v.$invalid.value) {
                return;
            }

            const creating = !isEditing.value;

            busy.value = true;

            try {
                await manager.createOrUpdate({ ...form, realmId: form.realmId || null });

                // the record keeps the realm it was created in, whatever the form
                // followed meanwhile
                if (creating && manager.data.value) {
                    form.realmId = manager.data.value.realmId ?? '';
                    form.parentId = manager.data.value.parentId ?? null;
                }
            } finally {
                busy.value = false;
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
                    key: TranslatorTranslationFieldKey.PARENT,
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

        const translationsApp = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.PATH_HINT },
                { key: TranslatorTranslationAppKey.PATH_REALM_HINT },
            ],
        );

        return {
            translationsSection,
            busy,
            v,
            isEditing,
            realmLock,
            parentQuery,
            parentRealmId,
            translationsApp,
            translationsDefault,
            setParent,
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
                                :rows="5"
                                @update:model-value="(next: string) => { v.fields.description.$model.value = next; }"
                            />
                        </VCFormGroup>
                    </IFieldValidation>
                </div>

                <template v-if="!isEditing && !realmLock">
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
                            <template #hint>
                                {{ translationsApp.pathRealmHint }}
                            </template>
                        </VCFormGroup>
                    </IFieldValidation>
                </template>

                <IFieldValidation
                    v-slot="{ value }"
                    :field="v.fields.parentId"
                >
                    <VCFormGroup :validation="value">
                        <template #label>
                            {{ translationsDefault.parent }}
                        </template>
                        <template #default>
                            <!-- a collection does not watch its query, so a new realm mounts a new picker -->
                            <AFormPathPicker
                                :key="parentRealmId || 'global'"
                                :value="v.fields.parentId.$model.value ?? ''"
                                :query="parentQuery"
                                @change="setParent"
                            />
                        </template>
                        <template #hint>
                            {{ translationsApp.pathHint }}
                        </template>
                    </VCFormGroup>
                </IFieldValidation>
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
