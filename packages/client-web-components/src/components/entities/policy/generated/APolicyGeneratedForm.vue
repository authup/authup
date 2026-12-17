<!--
  Copyright (c) 2026.
  Author Peter Placzek (tada5hi)
  For the full copyright and license information,
  view the LICENSE file that was distributed with this source code.
-->

<script lang="ts">
import type { JSONSchema } from '@authup/access';
import type { Policy } from '@authup/core-kit';
import { PolicyIssueCode } from '@authup/core-kit';
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { onChange, useTranslationsForNamespace, useUpdatedAt } from '@authup/client-web-kit';
import { IssueCode } from '@ebec/core';
import { IFieldValidation } from '@ilingo/validup-vue';
import { useValidup } from '@validup/vue';
import { createValidator } from '@validup/zod';
import {
    VCFormCheckbox,
    VCFormGroup,
    VCFormInput,
    VCFormNumber,
    VCFormSelect,
    VCFormTextarea,
} from '@vuecs/forms';
import { Container } from 'validup';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    watch,
} from 'vue';
import { z } from 'zod';
import AFormInputList from '../../../utility/form-input-list/AFormInputList.vue';
import { buildGeneratedFields, extractPolicyOptions } from './schema.ts';
import type { GeneratedField } from './types.ts';

/** A JSON field whose text does not parse holds this until it does. */
const INVALID_JSON = Symbol('invalid-json');

/**
 * A JSON Schema pattern is a unicode one; a pattern valid without the flag
 * only is read without it, and any other is left to the server.
 */
function buildPattern(pattern: string) : RegExp | undefined {
    for (const flags of ['u', '']) {
        try {
            return new RegExp(pattern, flags);
        } catch {
            // not valid with these flags
        }
    }

    return undefined;
}

function buildStringSchema(field: GeneratedField) : z.ZodType {
    let schema = z.string().min(Math.max(field.minLength ?? 0, field.required ? 1 : 0));

    if (typeof field.maxLength === 'number') {
        schema = schema.max(field.maxLength);
    }

    const pattern = typeof field.pattern === 'string' ? buildPattern(field.pattern) : undefined;

    return pattern ? schema.regex(pattern) : schema;
}

function buildNumberSchema(field: GeneratedField) : z.ZodType {
    let schema = field.kind === 'integer' ? z.number().int() : z.number();

    if (typeof field.minimum === 'number') {
        schema = schema.min(field.minimum);
    }

    if (typeof field.maximum === 'number') {
        schema = schema.max(field.maximum);
    }

    if (typeof field.exclusiveMinimum === 'number') {
        schema = schema.gt(field.exclusiveMinimum);
    }

    if (typeof field.exclusiveMaximum === 'number') {
        schema = schema.lt(field.exclusiveMaximum);
    }

    return schema;
}

function buildFieldSchema(field: GeneratedField) : z.ZodType {
    switch (field.kind) {
        case 'string':
            return buildStringSchema(field);
        case 'number':
        case 'integer':
            return buildNumberSchema(field);
        case 'boolean':
            return z.boolean();
        case 'enum': {
            const values = field.values || [];

            return z.custom((value) => typeof value === 'string' && values.includes(value), {
                message: 'Choose a value',
                params: { code: PolicyIssueCode.OPTION_UNSELECTED },
            });
        }
        case 'stringList': {
            const item = z.string().min(field.itemMinLength ?? 1);

            return z.array(typeof field.itemMaxLength === 'number' ? item.max(field.itemMaxLength) : item)
                .min(field.minItems ?? (field.required ? 1 : 0));
        }
        default:
            // null is the emptied text: an optional option skips the check
            return z.custom((value) => value !== null && typeof value !== 'undefined', {
                abort: true,
                message: 'The value is required',
                params: { code: IssueCode.REQUIRED },
            }).refine((value) => value !== INVALID_JSON);
    }
}

function toInitialValue(field: GeneratedField, value: unknown) : unknown {
    if (field.kind === 'stringList') {
        if (Array.isArray(value)) {
            return value.map((item) => String(item));
        }

        // an optional list stays absent until it holds an item
        return field.required ? [] : null;
    }

    if (typeof value === 'undefined' || value === null) {
        // an unchecked box reads false, so a required one holds false
        return field.kind === 'boolean' && field.required ? false : null;
    }

    return value;
}

function toJSONText(value: unknown) : string {
    return value === null || typeof value === 'undefined' ? '' : JSON.stringify(value, null, 2);
}

/**
 * The options form of a policy type the console has no form for, built
 * from the options schema the type publishes (`GET /policies/@types`). An
 * empty optional field is submitted as `null`, which removes the option.
 */
export default defineComponent({
    components: {
        AFormInputList,
        IFieldValidation,
        VCFormCheckbox,
        VCFormGroup,
        VCFormInput,
        VCFormNumber,
        VCFormSelect,
        VCFormTextarea,
    },
    props: {
        entity: { type: Object as PropType<Partial<Policy>> },
        schema: { type: Object as PropType<JSONSchema>, required: true },
    },
    setup(props) {
        const fields = computed(() => buildGeneratedFields(props.schema));

        const form = reactive<Record<string, unknown>>(
            Object.fromEntries(fields.value.map((field) => [field.key, toInitialValue(field, undefined)])),
        );
        const jsonTexts = reactive<Record<string, string>>({});

        const validator = computed(() => {
            const container = new Container<Record<string, unknown>>();

            for (const field of fields.value) {
                container.mount(
                    field.key,
                    field.required ? {} : { optional: (value: unknown) => value === null || typeof value === 'undefined' },
                    createValidator(buildFieldSchema(field)),
                );
            }

            return container;
        });

        const v = useValidup(validator, form, { name: 'type' });

        const assign = (entity?: Partial<Policy>, targets: GeneratedField[] = fields.value) => {
            const options = extractPolicyOptions(entity);

            for (const field of targets) {
                const value = toInitialValue(field, options[field.key]);

                v.fields.at(field.key).$model.value = value;

                if (field.kind === 'json') {
                    jsonTexts[field.key] = toJSONText(value);
                }
            }
        };

        const updatedAt = useUpdatedAt(() => props.entity as Policy);

        onChange(updatedAt, () => assign(props.entity));

        assign(props.entity);

        // A changed schema keeps what was entered for an option of the same kind.
        watch(fields, (next, previous) => {
            const kinds = new Map(previous.map((field) => [field.key, field.kind]));
            const keys = new Set(next.map((field) => field.key));

            for (const field of previous) {
                if (!keys.has(field.key)) {
                    delete form[field.key];
                    delete jsonTexts[field.key];
                }
            }

            assign(props.entity, next.filter((field) => kinds.get(field.key) !== field.kind));
        });

        const setText = (field: GeneratedField, text: string) => {
            v.fields.at(field.key).$model.value = text === '' ? null : text;
        };

        const setJSON = (field: GeneratedField, text: string) => {
            jsonTexts[field.key] = text;

            if (text.trim() === '') {
                v.fields.at(field.key).$model.value = null;

                return;
            }

            try {
                v.fields.at(field.key).$model.value = JSON.parse(text);
            } catch {
                v.fields.at(field.key).$model.value = INVALID_JSON;
            }
        };

        const isInvalidJSON = (field: GeneratedField) => v.fields.at(field.key).$model.value === INVALID_JSON;

        const readText = (field: GeneratedField) : string => {
            const { value } = v.fields.at(field.key).$model;

            return typeof value === 'string' ? value : '';
        };

        const readNumber = (field: GeneratedField) : number | null => {
            const { value } = v.fields.at(field.key).$model;

            return typeof value === 'number' ? value : null;
        };

        const setList = (field: GeneratedField, next: string[]) => {
            v.fields.at(field.key).$model.value = next.length === 0 && !field.required ? null : next;
        };

        const readList = (field: GeneratedField) : string[] => {
            const { value } = v.fields.at(field.key).$model;

            return Array.isArray(value) ? value : [];
        };

        const enumOptions = computed(() => Object.fromEntries(fields.value
            .filter((field) => field.kind === 'enum')
            .map((field) => [field.key, (field.values || []).map((value) => ({ value, label: value }))])));

        const translations = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.ATTRIBUTE_TYPE_JSON },
                { key: TranslatorTranslationAppKey.ATTRIBUTE_VALUE_JSON_INVALID },
            ],
        );

        return {
            enumOptions,
            fields,
            isInvalidJSON,
            jsonTexts,
            readList,
            readNumber,
            readText,
            setJSON,
            setList,
            setText,
            translations,
            v,
        };
    },
});
</script>
<template>
    <div class="flex flex-col gap-4">
        <template
            v-for="field in fields"
            :key="field.key"
        >
            <IFieldValidation
                v-slot="{ value }"
                :field="v.fields.at(field.key)"
            >
                <!-- a pristine field holds its issues back, so a form
                     opened for a type does not start out refusing it -->
                <VCFormGroup
                    :validation="v.fields.at(field.key).$dirty.value ? value : undefined"
                    :data-generated-field="field.key"
                >
                    <template
                        v-if="field.kind !== 'boolean' && field.kind !== 'stringList'"
                        #label
                    >
                        {{ field.label }}<span v-if="field.required"> *</span>
                        <span
                            v-if="field.kind === 'json'"
                            class="text-xs font-normal text-fg-muted"
                        > {{ translations.attributeTypeJson }}</span>
                    </template>

                    <VCFormInput
                        v-if="field.kind === 'string'"
                        :model-value="readText(field)"
                        @update:model-value="(next: string) => setText(field, next)"
                    />
                    <VCFormNumber
                        v-else-if="field.kind === 'number' || field.kind === 'integer'"
                        :model-value="readNumber(field)"
                        @update:model-value="(next: number | null) => { v.fields.at(field.key).$model.value = next ?? null; }"
                    />
                    <VCFormCheckbox
                        v-else-if="field.kind === 'boolean'"
                        :label-content="field.label"
                        :model-value="!!v.fields.at(field.key).$model.value"
                        @update:model-value="(next: boolean) => { v.fields.at(field.key).$model.value = next; }"
                    />
                    <VCFormSelect
                        v-else-if="field.kind === 'enum'"
                        :model-value="readText(field)"
                        :options="enumOptions[field.key]"
                        @update:model-value="(next: string) => setText(field, next)"
                    />
                    <AFormInputList
                        v-else-if="field.kind === 'stringList'"
                        :names="readList(field)"
                        :min-items="field.required ? (field.minItems ?? 0) : 0"
                        :item-min-length="field.itemMinLength ?? 1"
                        :item-max-length="field.itemMaxLength ?? null"
                        @changed="(next: string[]) => setList(field, next)"
                    >
                        <template #label>
                            {{ field.label }}<span v-if="field.required"> *</span>
                        </template>
                    </AFormInputList>
                    <template v-else>
                        <VCFormTextarea
                            :model-value="jsonTexts[field.key] ?? ''"
                            :rows="4"
                            class="font-mono text-sm"
                            :aria-invalid="isInvalidJSON(field)"
                            @update:model-value="(next: string) => setJSON(field, next)"
                        />
                        <p
                            v-if="isInvalidJSON(field)"
                            class="mt-1 text-sm text-error-600"
                            data-generated-json-invalid
                        >
                            {{ translations.attributeValueJsonInvalid }}
                        </p>
                    </template>

                    <template
                        v-if="field.hint"
                        #hint
                    >
                        {{ field.hint }}
                    </template>
                </VCFormGroup>
            </IFieldValidation>
        </template>
    </div>
</template>
