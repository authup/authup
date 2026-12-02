<!--
  - Copyright (c) 2023-2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { IdentityProvider } from '@authup/core-kit';
import { IdentityProviderValidator } from '@authup/core-kit';
import { ValidatorGroup, generateName } from '@authup/kit';
import { TranslatorTranslationAppKey, TranslatorTranslationFieldKey, TranslatorTranslationNamespace } from '@authup/i18n';
import {
    onChange,
    useIsEditing,
    useTranslations,
    useUpdatedAt,
} from '@authup/client-web-kit';
import { assignFormProperties } from '../../../core/index.ts';
import { useValidup } from '@validup/vue';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    useId,
} from 'vue';
import { VCFormGroup, VCFormInput, VCFormSwitchRow } from '@vuecs/forms';
import { IFieldValidation } from '@ilingo/validup-vue';
import { ANameInput } from '../../utility/index.ts';

export default defineComponent({
    components: {
        VCFormSwitchRow,
        ANameInput,
        VCFormGroup,
        VCFormInput,

        IFieldValidation,
    },
    props: { entity: { type: Object as PropType<Partial<IdentityProvider>> } },
    emits: ['updated'],
    setup(props, setup) {
        const nameSeed = useId();
        const form = reactive({
            name: '',
            displayName: '',
            enabled: true,
        });

        const isEditing = useIsEditing(computed(() => props.entity as IdentityProvider));

        // Shared `IdentityProviderValidator` from `@authup/core-kit`, scoped
        // via `pathsToInclude` to the keys this sub-form owns — the validator
        // also mounts `protocol` (required in every group, owned by the
        // parent form) and `realmId`; unscoped, those would keep the
        // sub-form permanently invalid with the issue on an unrendered
        // field. Registers under the parent `<AIdentityProviderOAuth2Form>` /
        // `<AIdentityProviderLdapForm>` collectors via `name: 'basic'`.
        const v = useValidup(
            new IdentityProviderValidator({ pathsToInclude: ['name', 'displayName', 'enabled'] }),
            form,
            {
                name: 'basic',
                group: computed(() => (isEditing.value ? ValidatorGroup.UPDATE : ValidatorGroup.CREATE)),
            },
        );

        const isNameEmpty = computed(() => !form.name || form.name.length === 0);

        const update = () => {
            setup.emit('updated', {
                data: form,
                valid: !v.$invalid.value,
            });
        };

        function assign(data: Partial<IdentityProvider> = {}) {
            assignFormProperties(form, data, { fields: v.fields });

            if (isNameEmpty.value) {
                form.name = generateName(nameSeed);
            }
        }

        setup.expose({ assign });

        const updatedAt = useUpdatedAt(() => props.entity as IdentityProvider);

        onChange(updatedAt, () => assign(props.entity));

        assign(props.entity);

        const translationsHint = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.IDENTITY_PROVIDER_ENABLED_HINT },
        ]);

        const translationsDefault = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.DISPLAY_NAME,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.NAME,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.ENABLED,
            },
        ]);

        const onEnabledChange = (value: boolean) => {
            v.fields.enabled.$model.value = value;
            update();
        };

        const onNameUpdate = (value: string) => {
            v.fields.name.$model.value = value;
            update();
        };

        return {
            translationsHint,
            v,
            translationsDefault,
            onNameUpdate,
            onEnabledChange,
        };
    },
});

</script>

<template>
    <div>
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
                    @update:model-value="onNameUpdate"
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

        <VCFormSwitchRow
            :model-value="v.fields.enabled.$model.value"
            :label="translationsDefault.enabled"
            :hint="translationsHint.identityProviderEnabledHint"
            @update:model-value="onEnabledChange"
        />
    </div>
</template>
