<!--
  Copyright (c) 2026.
  Author Peter Placzek (tada5hi)
  For the full copyright and license information,
  view the LICENSE file that was distributed with this source code.
-->

<script lang="ts">
import type { AttributesPolicy } from '@authup/access';
import { onChange, useTranslations, useUpdatedAt } from '@authup/client-web-kit';
import type { Policy } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationClientKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { isObject } from '@authup/kit';
import { IFieldValidation } from '@ilingo/validup-vue';
import { useValidup } from '@validup/vue';
import { createValidator } from '@validup/zod';
import {
    VCFormGroup,
    VCFormSelect,
    VCFormTextarea,
} from '@vuecs/forms';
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

// the select's stand-in for "no resource": a select option cannot be empty
const RESOURCE_NONE = '-';

type Form = {
    resource: string | null,
    query: Record<string, unknown> | null,
};

class AttributesPolicyFormValidator extends Container<Form> {
    protected initialize() {
        super.initialize();

        this.mount('resource', createValidator(z.string().min(1).max(64).nullable()));
        this.mount('query', createValidator(z.looseObject({})));
    }
}

/**
 * The options of an attributes policy: the resource its query reads and
 * the query as one JSON object, until a rule builder replaces the text.
 */
export default defineComponent({
    components: {
        IFieldValidation,
        VCFormGroup,
        VCFormSelect,
        VCFormTextarea,
    },
    props: { entity: { type: Object as PropType<Partial<Policy>> } },
    emits: ['updated'],
    setup(props) {
        const form = reactive<Form>({
            resource: null,
            query: null,
        });

        const v = useValidup(new AttributesPolicyFormValidator(), form, { name: 'type' });

        const text = ref('');

        const setText = (input: string) => {
            text.value = input;

            let value : unknown = null;

            try {
                value = JSON.parse(input);
            } catch {
                // not JSON
            }

            v.fields.query.$model.value = isObject(value) ? value : null;
        };

        const setResource = (value: unknown) => {
            v.fields.resource.$model.value = typeof value === 'string' && value !== RESOURCE_NONE ? value : null;
        };

        const assign = (entity: Partial<Policy> = {}) => {
            const options = entity as Partial<AttributesPolicy>;

            setResource(typeof options.resource === 'string' ? options.resource : null);
            setText(isObject(options.query) ? JSON.stringify(options.query, null, 2) : '');
        };

        const updatedAt = useUpdatedAt(() => props.entity as Policy);

        onChange(updatedAt, () => assign(props.entity));

        assign(props.entity);

        const resources = Object.values(TranslatorTranslationEntityKey) as string[];

        const translations = useTranslations([
            ...resources.map((key) => ({
                namespace: TranslatorTranslationNamespace.ENTITY,
                key,
                count: 1,
            })),
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTES_POLICY_RESOURCE },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTES_POLICY_RESOURCE_NONE },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTES_POLICY_RESOURCE_HINT },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTES_POLICY_QUERY },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTES_POLICY_QUERY_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK_DATA_INVALID },
        ]);

        const resourceOptions = computed<FormOption[]>(() => {
            const options : FormOption[] = [
                { value: RESOURCE_NONE, label: translations.attributesPolicyResourceNone },
                ...resources
                    .map((key) => ({ value: key, label: translations[key] || key }))
                    .sort((a, b) => a.label.localeCompare(b.label)),
            ];

            // a resource the console has no noun for (a resource server's own) stays selectable
            const stored = v.fields.resource.$model.value;

            if (stored && !resources.includes(stored)) {
                options.push({ value: stored, label: stored });
            }

            return options;
        });

        const resourceChoice = computed(() => v.fields.resource.$model.value || RESOURCE_NONE);

        // an empty query blocks the submit without a message: nothing was entered yet
        const queryInvalid = computed(() => text.value.trim() !== '' && v.fields.query.$model.value === null);

        return {
            queryInvalid,
            resourceChoice,
            resourceOptions,
            setResource,
            setText,
            text,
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
                data-attributes-policy-resource
            >
                <template #label>
                    {{ translations.attributesPolicyResource }}
                </template>
                <VCFormSelect
                    :model-value="resourceChoice"
                    :options="resourceOptions"
                    @update:model-value="setResource"
                />
                <template #hint>
                    {{ translations.attributesPolicyResourceHint }}
                </template>
            </VCFormGroup>
        </IFieldValidation>
        <VCFormGroup data-attributes-policy-query>
            <template #label>
                {{ translations.attributesPolicyQuery }}
            </template>
            <VCFormTextarea
                :model-value="text"
                :rows="8"
                class="font-mono text-sm"
                :aria-invalid="queryInvalid"
                @update:model-value="setText"
            />
            <p
                v-if="queryInvalid"
                class="mt-1 text-sm text-error-600"
                data-attributes-policy-query-invalid
            >
                {{ translations.permissionCheckDataInvalid }}
            </p>
            <template #hint>
                {{ translations.attributesPolicyQueryHint }}
            </template>
        </VCFormGroup>
    </div>
</template>
