<script lang="ts">
import {
    type PropType,
    computed,
    defineComponent,
    reactive,
    toRef,
    useId,
    watch,
} from 'vue';
import { useValidup } from '@validup/vue';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectStore,
    onChange,
    storeToRefs,
    useIsEditing,
    useTranslations,
    useUpdatedAt,
} from '@authup/client-web-kit';
import { assignFormProperties } from '../../../core/index.ts';
import { ValidatorGroup, generateName } from '@authup/kit';
import type { Policy } from '@authup/core-kit';
import { PolicyValidator } from '@authup/core-kit';
import type { FormOption } from '@vuecs/forms';
import {
    VCFormGroup,
    VCFormInput,
    VCFormSwitchRow,
    VCFormTextarea,
} from '@vuecs/forms';
import { BuiltInPolicyType } from '@authup/access';
import { AFormPathField } from '../path/index.ts';
import { AFormRealmPicker } from '../realm/index.ts';
import { IFieldValidation } from '@ilingo/validup-vue';
import {
    ANameInput,
} from '../../utility/index.ts';

export default defineComponent({
    components: {
        VCFormSwitchRow,
        ANameInput,
        AFormPathField,
        AFormRealmPicker,
        VCFormInput,
        VCFormGroup,
        VCFormTextarea,

        IFieldValidation,
    },
    props: {
        entity: { type: Object as PropType<Policy> },
        type: { type: String as PropType<string | null>, default: undefined },
    },
    emits: ['updated'],
    setup(props, setup) {
        const entity = toRef(props, 'entity');
        const nameSeed = useId();
        const form = reactive({
            name: '',
            invert: false,
            displayName: '',
            description: '',
            pathId: null as string | null,
            realmId: null as string | null,
            type: '',
        });

        const store = injectStore();
        const storeRefs = storeToRefs(store);

        const isEditing = useIsEditing(entity);
        const realmId = computed(() => {
            if (!storeRefs.realmIsRoot.value) {
                return storeRefs.realmId.value;
            }

            return entity.value ?
                entity.value.realmId :
                null;
        });

        const typeOptions: FormOption[] = [
            ...Object.values(BuiltInPolicyType).map((type) => ({
                label: type,
                value: type,
            })),
        ];

        // Shared backend validator from @authup/core-kit. Registers
        // under the parent `<APolicyForm>` collector via `name: 'basic'`
        // so the parent extracts via `extractValidupResultsFromChild('basic')`.
        const v = useValidup(
            new PolicyValidator(),
            form,
            {
                name: 'basic',
                group: computed(() => (isEditing.value ? ValidatorGroup.UPDATE : ValidatorGroup.CREATE)),
            },
        );

        function assign(data: Partial<Policy> = {}) {
            assignFormProperties(form, data, { fields: v.fields });
        }

        setup.expose({ assign });

        const updatedAt = useUpdatedAt(() => props.entity as Policy);

        onChange(updatedAt, () => assign(props.entity));

        assign(props.entity);

        if (form.name.length === 0) {
            form.name = generateName(nameSeed);
        }

        // no value on create would mean a global row, so a realm-bound
        // actor's realm is sent explicitly, and an untouched picker sends
        // null rather than an empty string
        if (!isEditing.value && !form.realmId) {
            form.realmId = realmId.value || null;
        }

        // A folder does not outlive the realm it was picked in.
        watch(() => form.realmId, () => {
            if (!isEditing.value) {
                form.pathId = null;
            }
        });

        // `type` is the policy discriminator owned by the parent
        // <APolicyForm>, not edited here. It's mounted (required on
        // CREATE) in the shared PolicyValidator, so feed the parent's
        // resolved value into the validated state — otherwise the basic
        // sub-form is permanently invalid and the submit button never
        // enables.
        watch(
            () => props.type,
            (value) => {
                form.type = value ?? '';
            },
            { immediate: true },
        );

        const handleUpdated = () => {
            setup.emit('updated', {
                data: form,
                valid: !v.$invalid.value,
            });
        };

        const translationsHint = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.POLICY_INVERT_HINT },
        ]);

        const translationsDefault = useTranslations([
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
                key: TranslatorTranslationFieldKey.INVERT,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.REALM,
                count: 1,
            },
        ]);

        return {
            translationsHint,
            isEditing,
            realmId,
            handleUpdated,
            translationsDefault,
            typeOptions,
            v,
        };
    },
});
</script>
<template>
    <div class="grid grid-cols-1 gap-x-4 md:grid-cols-2">
        <div class="contents">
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
                        @update:model-value="(next: string) => { v.fields.name.$model.value = next; handleUpdated(); }"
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
                        @change="handleUpdated"
                    />
                </VCFormGroup>
            </IFieldValidation>
            <div class="md:col-span-2">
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
                            rows="4"
                            @update:model-value="(next: string) => { v.fields.description.$model.value = next; }"
                            @change="handleUpdated"
                        />
                    </VCFormGroup>
                </IFieldValidation>
            </div>
            <VCFormSwitchRow
                class="md:col-span-2"
                :model-value="v.fields.invert.$model.value"
                :label="translationsDefault.invert"
                :hint="translationsHint.policyInvertHint"
                @update:model-value="(next: boolean) => { v.fields.invert.$model.value = next; handleUpdated(); }"
            />
        </div>
        <div
            v-if="!realmId && !isEditing"
            class="contents"
        >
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
                        @change="(value: string[]) => { v.fields.realmId.$model.value = value[0] || null; }"
                    />
                </VCFormGroup>
            </IFieldValidation>
        </div>
        <!-- the server refuses every update of a built-in policy -->
        <AFormPathField
            :field="v.fields.pathId"
            :realm-id="v.fields.realmId.$model.value"
            :disabled="!!entity?.builtIn"
            @change="(pathId: string | null) => { v.fields.pathId.$model.value = pathId; }"
        />
    </div>
</template>
