<!--
  Copyright (c) 2026.
  Author Peter Placzek (tada5hi)
  For the full copyright and license information,
  view the LICENSE file that was distributed with this source code.
-->

<script lang="ts">
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { useTranslationsForNamespace } from '@authup/client-web-kit';
import { isObject } from '@authup/kit';
import {
    VCFormCheckbox,
    VCFormGroup,
    VCFormInput,
    VCFormNumber,
    VCFormSelect,
    VCFormTextarea,
} from '@vuecs/forms';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    watch,
} from 'vue';
import AFormInputList from '../../../utility/form-input-list/AFormInputList.vue';
import type { PolicyDataField } from './types.ts';

/** A JSON field whose text does not parse holds this until it does. */
const INVALID = Symbol('invalid');

function readJSON(field: PolicyDataField, text: string) : unknown {
    try {
        const value : unknown = JSON.parse(text);

        return field.kind === 'record' && !isObject(value) ? INVALID : value;
    } catch {
        return INVALID;
    }
}

/**
 * The policy data a permission check sends, one field per data key the
 * permission's policies read. An empty field sends no key. Emits `changed`
 * with the data, or `null` while a JSON field does not parse.
 */
export default defineComponent({
    components: {
        AFormInputList,
        VCFormCheckbox,
        VCFormGroup,
        VCFormInput,
        VCFormNumber,
        VCFormSelect,
        VCFormTextarea,
    },
    props: {
        fields: {
            type: Array as PropType<PolicyDataField[]>,
            required: true,
        },
    },
    emits: ['changed'],
    setup(props, { emit }) {
        // the entered text (or list, number, flag) per key
        const inputs = reactive<Record<string, unknown>>({});

        const read = (field: PolicyDataField) : unknown => {
            const input = inputs[field.key];

            switch (field.kind) {
                case 'boolean':
                    return typeof input === 'boolean' ? input : undefined;
                case 'number':
                case 'integer':
                    return typeof input === 'number' ? input : undefined;
                case 'stringList':
                case 'recordKeys':
                    return Array.isArray(input) && input.length > 0 ? input : undefined;
                default: {
                    if (typeof input !== 'string' || input.trim() === '') {
                        return undefined;
                    }

                    if (field.kind === 'record' || field.kind === 'json') {
                        return readJSON(field, input);
                    }

                    if (field.kind === 'dateTime') {
                        const date = new Date(input);

                        return Number.isNaN(date.getTime()) ? INVALID : date.toISOString();
                    }

                    return input;
                }
            }
        };

        const values = computed(() => Object.fromEntries(props.fields.map((field) => [field.key, read(field)])));

        const isInvalid = (field: PolicyDataField) => values.value[field.key] === INVALID;

        watch(values, (next) => {
            const entries = Object.entries(next).filter(([, value]) => typeof value !== 'undefined');

            const invalid = entries.some(([, value]) => value === INVALID);

            emit('changed', invalid ? null : Object.fromEntries(entries));
        }, { immediate: true });

        const readText = (field: PolicyDataField) => (typeof inputs[field.key] === 'string' ? inputs[field.key] as string : '');
        const readNumber = (field: PolicyDataField) => (typeof inputs[field.key] === 'number' ? inputs[field.key] as number : null);
        const readList = (field: PolicyDataField) => (Array.isArray(inputs[field.key]) ? inputs[field.key] as string[] : []);

        const isChecked = (field: PolicyDataField) => inputs[field.key] === true;

        const set = (field: PolicyDataField, value: unknown) => {
            inputs[field.key] = value;
        };

        const translations = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.ATTRIBUTE_TYPE_JSON },
                { key: TranslatorTranslationAppKey.ATTRIBUTE_VALUE_JSON_INVALID },
            ],
        );

        return {
            isChecked,
            isInvalid,
            readList,
            readNumber,
            readText,
            set,
            translations,
        };
    },
});
</script>
<template>
    <div class="flex flex-col gap-3">
        <VCFormGroup
            v-for="field in fields"
            :key="field.key"
            :data-check-data-field="field.key"
        >
            <template
                v-if="field.kind !== 'boolean'"
                #label
            >
                {{ field.key }}
                <span
                    v-if="field.kind === 'record' || field.kind === 'json'"
                    class="text-xs font-normal text-fg-muted"
                > {{ translations.attributeTypeJson }}</span>
            </template>

            <VCFormInput
                v-if="field.kind === 'string'"
                :model-value="readText(field)"
                @update:model-value="(next: string) => set(field, next)"
            />
            <VCFormInput
                v-else-if="field.kind === 'dateTime'"
                type="datetime-local"
                :model-value="readText(field)"
                @update:model-value="(next: string) => set(field, next)"
            />
            <VCFormNumber
                v-else-if="field.kind === 'number' || field.kind === 'integer'"
                :model-value="readNumber(field)"
                @update:model-value="(next: number | null) => set(field, next)"
            />
            <VCFormCheckbox
                v-else-if="field.kind === 'boolean'"
                :label-content="field.key"
                :model-value="isChecked(field)"
                @update:model-value="(next: boolean) => set(field, next)"
            />
            <VCFormSelect
                v-else-if="field.kind === 'enum'"
                :model-value="readText(field)"
                :options="(field.values || []).map((value) => ({ value, label: value }))"
                @update:model-value="(next: string) => set(field, next)"
            />
            <AFormInputList
                v-else-if="field.kind === 'stringList' || field.kind === 'recordKeys'"
                :names="readList(field)"
                :min-items="0"
                @changed="(next: string[]) => set(field, next)"
            />
            <template v-else>
                <VCFormTextarea
                    :model-value="readText(field)"
                    :rows="3"
                    class="font-mono text-sm"
                    :aria-invalid="isInvalid(field)"
                    @update:model-value="(next: string) => set(field, next)"
                />
                <p
                    v-if="isInvalid(field)"
                    class="mt-1 text-sm text-error-600"
                    data-check-data-field-invalid
                >
                    {{ translations.attributeValueJsonInvalid }}
                </p>
            </template>
        </VCFormGroup>
    </div>
</template>
