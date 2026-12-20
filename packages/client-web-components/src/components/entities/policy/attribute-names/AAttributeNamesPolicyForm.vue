<!--
  Copyright (c) 2026.
  Author Peter Placzek (tada5hi)
  For the full copyright and license information,
  view the LICENSE file that was distributed with this source code.
-->

<script lang="ts">
import type { AttributeNamesPolicyValue } from '@authup/access';
import { onChange, useTranslations, useUpdatedAt } from '@authup/client-web-kit';
import type { Policy } from '@authup/core-kit';
import { TranslatorTranslationClientKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { IFieldValidation } from '@ilingo/validup-vue';
import { useValidup } from '@validup/vue';
import { createValidator } from '@validup/zod';
import { VCFormGroup, VCFormSelectSearch } from '@vuecs/forms';
import type { FormOption } from '@vuecs/forms';
import { Container } from 'validup';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    ref,
} from 'vue';
import { z } from 'zod';
import {
    buildAttributesRuleFieldOptions,
    clearAttributesRuleSearch,
    isAttributesRuleOptionHighlighted,
} from '../attributes/rules/index.ts';
import APolicyResourceSelect from '../resource/APolicyResourceSelect.vue';
import { usePolicyResourceFields } from '../resource/composable.ts';

type Form = {
    resource: string | null,
    names: string[],
};

class AttributeNamesPolicyFormValidator extends Container<Form> {
    protected initialize() {
        super.initialize();

        this.mount('resource', createValidator(z.string().min(1).max(64).nullable()));
        this.mount('names', createValidator(z.array(z.string().min(1).max(128)).min(1)));
    }
}

/**
 * The options of an attribute names policy: the resource the names belong
 * to and the names, picked from its fields or typed in as a path the
 * schema does not list.
 */
export default defineComponent({
    components: {
        APolicyResourceSelect,
        IFieldValidation,
        VCFormGroup,
        VCFormSelectSearch,
    },
    props: { entity: { type: Object as PropType<Partial<Policy>> } },
    emits: ['updated'],
    setup(props, setup) {
        const form = reactive<Form>({
            resource: null,
            names: [],
        });

        const v = useValidup(new AttributeNamesPolicyFormValidator(), form, { name: 'type' });

        function assign(data: Partial<AttributeNamesPolicyValue> = {}) {
            v.fields.resource.$model.value = typeof data.resource === 'string' ? data.resource : null;
            v.fields.names.$model.value = Array.isArray(data.names) ? [...data.names] : [];
        }

        setup.expose({ assign });

        const updatedAt = useUpdatedAt(() => props.entity as Policy);

        onChange(updatedAt, () => assign(props.entity));

        assign(props.entity);

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTES_POLICY_RESOURCE },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTES_POLICY_FIELD },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTE_NAMES_POLICY_NAMES },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTE_NAMES_POLICY_RESOURCE_HINT },
        ]);

        const fields = usePolicyResourceFields(() => v.fields.resource.$model.value);

        const term = ref('');

        const nameOptions = computed<FormOption[]>(() => buildAttributesRuleFieldOptions(
            fields.value.map((field) => field.key),
            term.value,
            v.fields.names.$model.value,
        ));

        const setNames = (input: unknown) => {
            const names = Array.isArray(input) ?
                input.filter((name): name is string => typeof name === 'string' && name.trim() !== '') :
                [];

            v.fields.names.$model.value = names;
            setup.emit('updated', names);
        };

        // remote mode commits nothing on Enter without a highlighted row: add the best match
        const addFirstName = (event: unknown) => {
            if (isAttributesRuleOptionHighlighted(event)) {
                return;
            }

            const chosen = v.fields.names.$model.value;
            const next = nameOptions.value.find((option) => !chosen.includes(option.value as string));

            if (!next) {
                return;
            }

            setNames([...chosen, next.value]);
            clearAttributesRuleSearch(event);
        };

        const setResource = (value: string | null) => {
            v.fields.resource.$model.value = value;
        };

        return {
            addFirstName,
            nameOptions,
            setNames,
            setResource,
            setTerm: (input: string) => {
                term.value = input;
            },
            translations,
            v,
        };
    },
});
</script>
<template>
    <div class="flex flex-col gap-3">
        <IFieldValidation
            v-slot="{ value }"
            :field="v.fields.resource"
        >
            <VCFormGroup
                :validation="value"
                data-attribute-names-policy-resource
            >
                <template #label>
                    {{ translations.attributesPolicyResource }}
                </template>
                <APolicyResourceSelect
                    :model-value="v.fields.resource.$model.value"
                    @update:model-value="setResource"
                />
                <template #hint>
                    {{ translations.attributeNamesPolicyResourceHint }}
                </template>
            </VCFormGroup>
        </IFieldValidation>
        <IFieldValidation
            v-slot="{ value }"
            :field="v.fields.names"
        >
            <VCFormGroup
                :validation="value"
                data-attribute-names-policy-names
            >
                <template #label>
                    {{ translations.attributeNamesPolicyNames }}
                </template>
                <VCFormSelectSearch
                    :model-value="v.fields.names.$model.value"
                    :options="nameOptions"
                    :placeholder="translations.attributesPolicyField"
                    :aria-label="translations.attributeNamesPolicyNames"
                    :search-debounce="0"
                    :close-on-select="false"
                    remote
                    data-attribute-names-policy-name
                    @update:search="setTerm"
                    @update:model-value="setNames"
                    @keydown.enter="addFirstName"
                />
            </VCFormGroup>
        </IFieldValidation>
    </div>
</template>
