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
 * One input of the form: a field, or a key of a typed record field. The
 * id is the key tuple, since a dotted label may name either.
 */
type Row = {
    id: string,
    label: string,
    field: PolicyDataField,
};

function buildRowId(...keys: string[]) : string {
    return JSON.stringify(keys);
}

function readRows(fields: PolicyDataField[]) : Row[] {
    return fields.flatMap((field) => (field.kind === 'record' && field.fields && field.fields.length > 0 ?
        field.fields.map((sub) => ({
            id: buildRowId(field.key, sub.key),
            label: `${field.key}.${sub.key}`,
            field: sub,
        })) :
        {
            id: buildRowId(field.key),
            label: field.key,
            field,
        }));
}

const RESERVED_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Set a dotted path into the object, creating the objects it passes. A
 * path through a reserved segment is not set.
 */
function setPath(target: Record<string, unknown>, path: string, value: unknown) {
    const parts = path.split('.');

    const reserved = parts.some((part) => RESERVED_SEGMENTS.has(part));

    if (reserved) {
        return;
    }

    let current = target;

    for (const part of parts.slice(0, -1)) {
        if (!Object.hasOwn(current, part) || !isObject(current[part])) {
            current[part] = {};
        }

        current = current[part] as Record<string, unknown>;
    }

    current[parts[parts.length - 1]] = value;
}

/**
 * The policy data a permission check sends, one field per data key the
 * permission's policies read; a typed record takes one input per key its
 * policies read. An empty field sends no key. Emits `changed`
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

        const rows = computed(() => readRows(props.fields));

        const read = (id: string, field: PolicyDataField) : unknown => {
            const input = inputs[id];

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

        const inputValues = computed(() => Object.fromEntries(rows.value.map((row) => [row.id, read(row.id, row.field)])));

        const readInput = (...keys: string[]) => inputValues.value[buildRowId(...keys)];

        const isInvalid = (row: Row) => inputValues.value[row.id] === INVALID;

        const readRecord = (key: string, fields: PolicyDataField[]) : unknown => {
            const output : Record<string, unknown> = {};
            let empty = true;

            // an ancestor first, so a descendant's value lands inside it
            const ordered = [...fields].sort((a, b) => a.key.split('.').length - b.key.split('.').length);

            for (const sub of ordered) {
                const value = readInput(key, sub.key);

                if (value === INVALID) {
                    return INVALID;
                }

                if (typeof value !== 'undefined') {
                    // a copy: the parsed input is cached, a descendant writes into it
                    setPath(output, sub.key, typeof value === 'object' && value !== null ? structuredClone(value) : value);
                    empty = false;
                }
            }

            return empty ? undefined : output;
        };

        const values = computed(() => Object.fromEntries(props.fields.map((field) => [
            field.key,
            field.kind === 'record' && field.fields && field.fields.length > 0 ?
                readRecord(field.key, field.fields) :
                readInput(field.key),
        ])));

        watch(values, (next) => {
            const entries = Object.entries(next).filter(([, value]) => typeof value !== 'undefined');

            const invalid = entries.some(([, value]) => value === INVALID);

            emit('changed', invalid ? null : Object.fromEntries(entries));
        }, { immediate: true });

        const readText = (row: Row) => (typeof inputs[row.id] === 'string' ? inputs[row.id] as string : '');
        const readNumber = (row: Row) => (typeof inputs[row.id] === 'number' ? inputs[row.id] as number : null);
        const readList = (row: Row) => (Array.isArray(inputs[row.id]) ? inputs[row.id] as string[] : []);

        const isChecked = (row: Row) => inputs[row.id] === true;

        const set = (row: Row, value: unknown) => {
            inputs[row.id] = value;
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
            rows,
            set,
            translations,
        };
    },
});
</script>
<template>
    <div class="flex flex-col gap-3">
        <VCFormGroup
            v-for="row in rows"
            :key="row.id"
            :data-check-data-field="row.label"
        >
            <template
                v-if="row.field.kind !== 'boolean'"
                #label
            >
                {{ row.label }}
                <span
                    v-if="row.field.kind === 'record' || row.field.kind === 'json'"
                    class="text-xs font-normal text-fg-muted"
                > {{ translations.attributeTypeJson }}</span>
            </template>

            <VCFormInput
                v-if="row.field.kind === 'string'"
                :model-value="readText(row)"
                @update:model-value="(next: string) => set(row, next)"
            />
            <VCFormInput
                v-else-if="row.field.kind === 'dateTime'"
                type="datetime-local"
                :model-value="readText(row)"
                @update:model-value="(next: string) => set(row, next)"
            />
            <VCFormNumber
                v-else-if="row.field.kind === 'number' || row.field.kind === 'integer'"
                :model-value="readNumber(row)"
                @update:model-value="(next: number | null) => set(row, next)"
            />
            <VCFormCheckbox
                v-else-if="row.field.kind === 'boolean'"
                :label-content="row.label"
                :model-value="isChecked(row)"
                @update:model-value="(next: boolean) => set(row, next)"
            />
            <VCFormSelect
                v-else-if="row.field.kind === 'enum'"
                :model-value="readText(row)"
                :options="(row.field.values || []).map((value) => ({ value, label: value }))"
                @update:model-value="(next: string) => set(row, next)"
            />
            <AFormInputList
                v-else-if="row.field.kind === 'stringList' || row.field.kind === 'recordKeys'"
                :names="readList(row)"
                :min-items="0"
                @changed="(next: string[]) => set(row, next)"
            />
            <template v-else>
                <VCFormTextarea
                    :model-value="readText(row)"
                    :rows="3"
                    class="font-mono text-sm"
                    :aria-invalid="isInvalid(row)"
                    @update:model-value="(next: string) => set(row, next)"
                />
                <p
                    v-if="isInvalid(row)"
                    class="mt-1 text-sm text-error-600"
                    data-check-data-field-invalid
                >
                    {{ translations.attributeValueJsonInvalid }}
                </p>
            </template>
        </VCFormGroup>
    </div>
</template>
