<!--
  - Copyright (c) 2022-2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { Path, User } from '@authup/core-kit';
import {
    EntityType,
    UserValidator,
    buildUserFakeEmail,
    isUserFakeEmail,
} from '@authup/core-kit';
import { ValidatorGroup, generateName, omitRecord } from '@authup/kit';
import {
    LOCALES,
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { OAuth2UIColorMode } from '@authup/specs';
import { defineQuery } from '@rapiq/core';
import {
    useIsEditing,
    useTranslations,
    useTranslationsForNamespace,
    useUpdatedAt,
} from '@authup/client-web-kit';
import { assignFormProperties, useServerIssues } from '../../../core/index.ts';
import { useValidup } from '@validup/vue';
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
    VCFormGroup,
    VCFormInput,
    VCFormSection,
    VCFormSelect,
    VCFormSwitchRow,
} from '@vuecs/forms';
import type { FormOption } from '@vuecs/forms';
import {
    AAttributesEditor,
    AFormSubmit,
    ANameInput,
    AToggleButton,
    defineEntityManager,
    defineEntityVEmitOptions,
    useFormSectionOrder,
    useStoredAttributes,
} from '../../utility/index.ts';
import type { AttributesEditorChange } from '../../utility/index.ts';
import { USER_FORM_SECTIONS } from './constants.ts';
import { AFormPathPicker } from '../path/index.ts';
import { ARealms } from '../realm/index.ts';
import { IFieldValidation } from '@ilingo/validup-vue';

// `User` carries an extra-attributes index signature, and @validup/vue's
// FieldsAccessor collapses to that signature instead of keeping the declared
// keys, so every `v.fields.<key>` degrades to `FieldState<any> | undefined`
// (tada5hi/validup#455). Pinning the composable to an index-signature-free
// projection restores typed field access.
type UserFormState = Pick<User, 'active' | 'name' | 'nameLocked' | 'displayName' | 'email' | 'emailVerified' | 'pathId' | 'realmId' | 'locale' | 'colorMode'>;

// the select value of "no preference", which the record stores as null
const PREFERENCE_DEFAULT = 'default';

export default defineComponent({
    components: {
        VCFormSection,
        VCFormSwitchRow,
        AAttributesEditor,
        AFormPathPicker,
        ARealms,
        AFormSubmit,
        ANameInput,
        AToggleButton,
        VCFormGroup,
        VCFormInput,
        VCFormSelect,

        IFieldValidation,
    },
    props: {
        entity: {
            type: Object as PropType<User | null>,
            default: undefined,
        },
        realmId: {
            type: String as PropType<string | null>,
            default: undefined,
        },
        canManage: {
            type: Boolean,
            default: true,
        },
        /**
         * The sections to render, in order: a key of `USER_FORM_SECTIONS`,
         * `submit` for the button, or a custom key with a `section-<key>`
         * slot. Hiding a section keeps its fields' validation, so hiding one
         * with a required field leaves the form unsubmittable.
         */
        sections: {
            type: Array as PropType<string[]>,
            default: undefined,
        },
    },
    emits: defineEntityVEmitOptions<User>(),
    setup(props, ctx) {
        const { order, isCustom } = useFormSectionOrder(() => props.sections, USER_FORM_SECTIONS, ctx.slots);

        const busy = ref(false);
        const nameSeed = useId();
        const form = reactive<UserFormState>({
            active: true,
            name: '',
            nameLocked: false,
            displayName: '',
            email: '',
            emailVerified: false,
            pathId: null,
            realmId: '',
            locale: null,
            colorMode: null,
        });

        const manager = defineEntityManager({
            type: EntityType.USER,
            setup: ctx,
            props,
            onFailed: (error) => showServerIssues(error),
        });

        const isEditing = useIsEditing(manager.data);

        const v = useValidup<UserFormState>(
            new UserValidator(),
            form,
            { group: computed(() => (isEditing.value ? ValidatorGroup.UPDATE : ValidatorGroup.CREATE)) },
        );
        const showServerIssues = useServerIssues(v);

        const attributes = ref<AttributesEditorChange>({ patch: {}, valid: true });
        const onAttributesChange = (next: AttributesEditorChange) => {
            attributes.value = next;
        };

        const isInvalid = computed(() => v.$invalid.value || !attributes.value.valid);

        const updatedAt = useUpdatedAt(() => props.entity);

        const isRealmLocked = computed(() => !!props.realmId);

        // A user keeps the realm it was created in, so the picker is a
        // create-time control only (see the realm-immutability rule in
        // .agents/architecture.md). The API mounts realmId for CREATE alone,
        // and the junction rows plus every per-user child table denormalize
        // it, so offering the picker on an existing record would promise a
        // move the server can not perform.
        const showRealmPicker = computed(() => props.canManage &&
            !isRealmLocked.value &&
            !isEditing.value);

        // The realm the folder picker scopes to, '' while a create form has
        // none yet. That empty value is what hides the picker: there are no
        // global folders, so an unscoped query would ask for `realmId = ''`
        // against a uuid column.
        const resolvedRealmId = computed<string>(() => form.realmId || '');

        // A folder is realm bound, so the picker lists the tree of that realm.
        // Unlike the realm picker it renders on edit too: a user is movable
        // between folders.
        const pathQuery = computed(() => defineQuery<Path>({ filters: { realmId: [resolvedRealmId.value] } }));

        function initForm() {
            // a refreshed record without a preference shows Default again,
            // unless the field holds an edit of its own
            const record = manager.data.value;
            const preferences = ['locale', 'colorMode'] as const;

            for (const key of preferences) {
                const stored = !!record && Object.prototype.hasOwnProperty.call(record, key);

                if (!stored && !v.fields.at(key).$dirty.value) {
                    form[key] = null;
                }
            }

            if (
                !!manager.data.value &&
                typeof manager.data.value.nameLocked !== 'undefined'
            ) {
                form.nameLocked = manager.data.value.nameLocked;
            }

            assignFormProperties(form, manager.data.value, { fields: v.fields });

            if (form.name.length === 0) {
                form.name = generateName(nameSeed);

                if (!form.email || isUserFakeEmail(form.email)) {
                    form.email = buildUserFakeEmail(form.name);
                }
            }

            // Locked-realm prop wins over any realmId pulled from the
            // loaded entity — apply after assign.
            if (props.realmId) {
                form.realmId = props.realmId;
            }
        }

        watch(updatedAt, (val, oldVal) => {
            if (!val || val === oldVal) {
                return;
            }

            manager.data.value = props.entity ?? undefined;
            initForm();
        });

        initForm();

        // An open create form follows the realm it is given, and a folder
        // does not outlive the realm it was picked in.
        watch(() => props.realmId, (value) => {
            if (!isEditing.value) {
                form.realmId = value ?? '';
            }
        });

        watch(() => form.realmId, () => {
            if (!isEditing.value) {
                form.pathId = null;
            }
        });

        const submit = async () => {
            if (busy.value || isInvalid.value) {
                return;
            }

            const creating = !isEditing.value;

            busy.value = true;

            try {
                // The admin-only keys have to be gated on the PAYLOAD, not only
                // in the template: a self-edit is evaluated against the
                // `system.user-names-self-manage` denylist, which denies on key
                // presence rather than on a changed value, so posting them at
                // their unchanged values rejects the whole save.
                const hasAttributes = Object.keys(attributes.value.patch).length > 0;

                await manager.createOrUpdate(
                    props.canManage ?
                        { ...form, ...(hasAttributes ? { attributes: attributes.value.patch } : {}) } :
                        omitRecord({ ...form }, [
                            'active',
                            'nameLocked',
                            'emailVerified',
                            'pathId',
                        ]),
                );

                // the record keeps the realm it was created in, whatever the form
                // followed meanwhile
                if (creating && manager.data.value) {
                    form.realmId = manager.data.value.realmId ?? '';
                    form.pathId = manager.data.value.pathId ?? null;
                }
            } finally {
                busy.value = false;
            }
        };

        const onNameChange = (input: string) => {
            v.fields.name.$model.value = input;

            const currentEmail = v.fields.email.$model.value as string;

            if (!currentEmail || isUserFakeEmail(currentEmail)) {
                v.fields.email.$model.value = buildUserFakeEmail(input);
            }
        };

        const translationsSection = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_STATUS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_STATUS_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.USER_STATUS_NAME_LOCKED },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.USER_STATUS_ACTIVE_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.USER_STATUS_NAME_LOCKED_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.USER_STATUS_EMAIL_VERIFIED_HINT },
        ]);

        const translationsDefault = useTranslations(
            [
                {
                    namespace: TranslatorTranslationNamespace.COMMON,
                    key: TranslatorTranslationCommonKey.ACTIVE,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.DISPLAY_NAME,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.EMAIL,
                },
                {
                    namespace: TranslatorTranslationNamespace.COMMON,
                    key: TranslatorTranslationCommonKey.EMAIL_VERIFIED,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.NAME,
                },
                {
                    namespace: TranslatorTranslationNamespace.FIELD,
                    key: TranslatorTranslationFieldKey.DESCRIPTION,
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
                { key: TranslatorTranslationAppKey.FORM_SECTION_PREFERENCES },
                { key: TranslatorTranslationAppKey.FORM_SECTION_PREFERENCES_HINT },
                { key: TranslatorTranslationAppKey.FORM_SECTION_ATTRIBUTES },
                { key: TranslatorTranslationAppKey.FORM_SECTION_ATTRIBUTES_HINT },
            ],
        );

        const translationsPreferences = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.LOCALE },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.COLOR_MODE },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.DEFAULT },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.LIGHT },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.DARK },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.SYSTEM },
        ]);

        const localeOptions = computed<FormOption[]>(() => {
            const options : FormOption[] = [
                { value: PREFERENCE_DEFAULT, label: translationsPreferences.default },
                ...LOCALES.map((locale) => ({ value: locale.code, label: locale.nativeName })),
            ];

            // a stored tag authup has no catalog for stays selectable
            const current = v.fields.locale.$model.value;

            const known = options.some((option) => option.value === current);

            if (current && !known) {
                options.push({ value: current, label: current });
            }

            return options;
        });

        const colorModeOptions = computed<FormOption[]>(() => [
            { value: PREFERENCE_DEFAULT, label: translationsPreferences.default },
            { value: OAuth2UIColorMode.LIGHT, label: translationsPreferences.light },
            { value: OAuth2UIColorMode.DARK, label: translationsPreferences.dark },
            { value: OAuth2UIColorMode.SYSTEM, label: translationsPreferences.system },
        ]);

        const toPreferenceChoice = (value: string | null | undefined) : string => value || PREFERENCE_DEFAULT;

        const onLocaleChange = (value: unknown) => {
            v.fields.locale.$model.value = typeof value === 'string' && value !== PREFERENCE_DEFAULT ? value : null;
        };

        const onColorModeChange = (value: unknown) => {
            const match = Object.values(OAuth2UIColorMode).find((mode) => mode === value);

            v.fields.colorMode.$model.value = match ?? null;
        };

        const storedAttributes = useStoredAttributes(manager.data);

        return {
            onAttributesChange,
            storedAttributes,
            isInvalid,
            isCustom,
            order,
            translationsSection,
            busy,
            form,
            v,
            isEditing,
            pathQuery,
            resolvedRealmId,
            showRealmPicker,
            translationsApp,
            translationsDefault,
            translationsPreferences,
            localeOptions,
            colorModeOptions,
            toPreferenceChoice,
            onLocaleChange,
            onColorModeChange,
            onNameChange,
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
                                    :model-value="v.fields.name.$model.value"
                                    :disabled="form.nameLocked"
                                    @update:model-value="onNameChange"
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

                        <IFieldValidation
                            v-slot="{ value }"
                            :field="v.fields.email"
                        >
                            <VCFormGroup :validation="value">
                                <template #label>
                                    {{ translationsDefault.email }}
                                </template>
                                <VCFormInput
                                    v-model="v.fields.email.$model.value"
                                    type="email"
                                    placeholder="...@..."
                                />
                            </VCFormGroup>
                        </IFieldValidation>

                        <template v-if="$props.canManage">
                            <!-- folders are realm bound, so the picker waits for a realm -->
                            <template v-if="resolvedRealmId">
                                <IFieldValidation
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
                            </template>
                        </template>
                        <div
                            v-if="showRealmPicker"
                            class="vc-form-section-full"
                        >
                            <ARealms>
                                <template #itemActions="pickerProps">
                                    <AToggleButton
                                        :value="form.realmId === pickerProps.data.id"
                                        :is-busy="pickerProps.busy"
                                        @changed="(value: boolean) => { v.fields.realmId.$model.value = value ? pickerProps.data.id : ''; }"
                                    />
                                </template>
                            </ARealms>
                        </div>
                    </slot>
                </VCFormSection>
                <VCFormSection
                    v-else-if="key === 'preferences'"
                    title-tag="h2"
                    data-section="preferences"
                    :title="translationsApp.formSectionPreferences"
                    :description="translationsApp.formSectionPreferencesHint"
                >
                    <slot
                        name="section-preferences"
                        :fields="v.fields"
                        :busy="busy"
                    >
                        <IFieldValidation
                            v-slot="{ value }"
                            :field="v.fields.locale"
                        >
                            <VCFormGroup :validation="value">
                                <template #label>
                                    {{ translationsPreferences.locale }}
                                </template>
                                <VCFormSelect
                                    :model-value="toPreferenceChoice(v.fields.locale.$model.value)"
                                    :disabled="busy"
                                    :options="localeOptions"
                                    @update:model-value="onLocaleChange"
                                />
                            </VCFormGroup>
                        </IFieldValidation>
                        <IFieldValidation
                            v-slot="{ value }"
                            :field="v.fields.colorMode"
                        >
                            <VCFormGroup :validation="value">
                                <template #label>
                                    {{ translationsPreferences.colorMode }}
                                </template>
                                <VCFormSelect
                                    :model-value="toPreferenceChoice(v.fields.colorMode.$model.value)"
                                    :disabled="busy"
                                    :options="colorModeOptions"
                                    @update:model-value="onColorModeChange"
                                />
                            </VCFormGroup>
                        </IFieldValidation>
                    </slot>
                </VCFormSection>
                <VCFormSection
                    v-else-if="key === 'status' && $props.canManage"
                    title-tag="h2"
                    data-section="status"
                    :title="translationsSection.formSectionStatus"
                    :description="translationsSection.formSectionStatusHint"
                >
                    <slot
                        name="section-status"
                        :fields="v.fields"
                        :busy="busy"
                    >
                        <VCFormSwitchRow
                            v-model="form.active"
                            data-user-status="active"
                            :label="translationsDefault.active"
                            :hint="translationsSection.userStatusActiveHint"
                        />
                        <VCFormSwitchRow
                            v-if="$props.entity"
                            v-model="form.nameLocked"
                            data-user-status="nameLocked"
                            :label="translationsSection.userStatusNameLocked"
                            :hint="translationsSection.userStatusNameLockedHint"
                        />
                        <VCFormSwitchRow
                            v-model="form.emailVerified"
                            data-user-status="emailVerified"
                            :label="translationsDefault.emailVerified"
                            :hint="translationsSection.userStatusEmailVerifiedHint"
                        />
                    </slot>
                </VCFormSection>
                <VCFormSection
                    v-else-if="key === 'attributes' && $props.canManage"
                    title-tag="h2"
                    data-section="attributes"
                    :title="translationsApp.formSectionAttributes"
                    :description="translationsApp.formSectionAttributesHint"
                >
                    <slot
                        name="section-attributes"
                        :fields="v.fields"
                        :busy="busy"
                    >
                        <div class="vc-form-section-full">
                            <AAttributesEditor
                                :value="storedAttributes"
                                :disabled="busy"
                                @change="onAttributesChange"
                            />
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
