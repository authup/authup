<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { AttributeValue } from '@authup/core-kit';
import {
    ATTRIBUTE_CUSTOM_KEYS_MAX,
    ATTRIBUTE_VALUE_LENGTH_MAX,
    AttributeValueType,
} from '@authup/core-kit';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { useTranslations } from '@authup/client-web-kit';
import { VCButton } from '@vuecs/button';
import {
    VCFormInput,
    VCFormSelect,
    VCFormTextarea,
} from '@vuecs/forms';
import type { FormOption } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    ref,
    watch,
} from 'vue';
import { buildAttributeEditorRow, evaluateAttributeEditorRows } from './module.ts';
import type {
    AttributeEditorIssue,
    AttributeEditorRow,
    AttributeEditorType,
    AttributesEditorChange,
} from './types.ts';

const TYPES : AttributeEditorType[] = [
    AttributeValueType.STRING,
    AttributeValueType.NUMBER,
    AttributeValueType.BOOLEAN,
    AttributeValueType.JSON,
];

export default defineComponent({
    components: {
        VCButton,
        VCFormInput,
        VCFormSelect,
        VCFormTextarea,
        VCIcon,
    },
    props: {
        /** The stored custom attributes the patch is derived against. */
        value: {
            type: Object as PropType<Record<string, AttributeValue> | null>,
            default: undefined,
        },
        disabled: {
            type: Boolean,
            default: false,
        },
    },
    emits: { change: (_change: AttributesEditorChange) => true },
    setup(props, ctx) {
        let counter = 0;
        const rows = ref<AttributeEditorRow[]>([]);

        const stored = computed<Record<string, AttributeValue>>(() => props.value ?? {});

        const assign = () => {
            rows.value = Object.entries(stored.value)
                .filter(([, value]) => value !== null)
                .map(([key, value]) => buildAttributeEditorRow(counter++, key, value));
        };

        watch(() => props.value, assign, { immediate: true });

        const state = computed(() => evaluateAttributeEditorRows(stored.value, rows.value));

        watch(state, (next) => {
            ctx.emit('change', { patch: next.patch, valid: next.valid });
        });

        const canAdd = computed(() => rows.value.length < ATTRIBUTE_CUSTOM_KEYS_MAX);

        const add = () => {
            if (!canAdd.value) {
                return;
            }

            rows.value.push({
                id: counter++,
                key: '',
                type: AttributeValueType.STRING,
                text: '',
                flag: false,
            });
        };

        const remove = (id: number) => {
            rows.value = rows.value.filter((row) => row.id !== id);
        };

        const setType = (row: AttributeEditorRow, input: unknown) => {
            const type = TYPES.find((item) => item === input);

            if (!type || type === row.type) {
                return;
            }

            if (type === AttributeValueType.BOOLEAN) {
                row.flag = row.text.trim() === 'true';
            } else if (row.type === AttributeValueType.BOOLEAN) {
                row.text = row.flag ? 'true' : 'false';
                row.flag = false;
            }

            row.type = type;
        };

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.KEY },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.TYPE },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.VALUE },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.ADD },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.REMOVE },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.NO_ITEMS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ATTRIBUTE_TYPE_STRING },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ATTRIBUTE_TYPE_NUMBER },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ATTRIBUTE_TYPE_BOOLEAN },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ATTRIBUTE_TYPE_JSON },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ATTRIBUTE_KEY_INVALID },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ATTRIBUTE_KEY_DUPLICATE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ATTRIBUTE_VALUE_NUMBER_INVALID },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ATTRIBUTE_VALUE_JSON_INVALID },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.ATTRIBUTE_VALUE_TOO_LONG,
                data: { max: ATTRIBUTE_VALUE_LENGTH_MAX },
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.ATTRIBUTES_MAX,
                data: { max: ATTRIBUTE_CUSTOM_KEYS_MAX },
            },
        ]);

        const typeOptions = computed<FormOption[]>(() => [
            { value: AttributeValueType.STRING, label: translations.attributeTypeString },
            { value: AttributeValueType.NUMBER, label: translations.attributeTypeNumber },
            { value: AttributeValueType.BOOLEAN, label: translations.attributeTypeBoolean },
            { value: AttributeValueType.JSON, label: translations.attributeTypeJson },
        ]);

        const booleanOptions : FormOption[] = [
            { value: 'true', label: 'true' },
            { value: 'false', label: 'false' },
        ];

        const messages = computed<Record<AttributeEditorIssue, string>>(() => ({
            keyInvalid: translations.attributeKeyInvalid,
            keyDuplicate: translations.attributeKeyDuplicate,
            numberInvalid: translations.attributeValueNumberInvalid,
            jsonInvalid: translations.attributeValueJsonInvalid,
            tooLong: translations.attributeValueTooLong,
        }));

        const readMessages = (row: AttributeEditorRow) : string[] => {
            const issues = state.value.issues[row.id];

            if (!issues) {
                return [];
            }

            return [issues.key, issues.value]
                .filter((issue) => typeof issue !== 'undefined')
                .map((issue) => messages.value[issue]);
        };

        return {
            rows,
            state,
            canAdd,
            add,
            remove,
            setType,
            readMessages,
            typeOptions,
            booleanOptions,
            translations,
        };
    },
});
</script>
<template>
    <div
        class="flex flex-col gap-2"
        data-attributes-editor
    >
        <p
            v-if="rows.length === 0"
            class="text-sm text-fg-muted"
        >
            {{ translations.noItems }}
        </p>
        <div
            v-for="row in rows"
            :key="row.id"
            class="flex flex-col gap-1"
            data-attribute-row
        >
            <div class="flex items-start gap-2">
                <div class="min-w-0 flex-1">
                    <VCFormInput
                        v-model="row.key"
                        data-attribute-key
                        :placeholder="translations.key"
                        :aria-label="translations.key"
                        :aria-invalid="!!state.issues[row.id]?.key"
                        :disabled="disabled"
                    />
                </div>
                <div class="w-32 shrink-0">
                    <VCFormSelect
                        data-attribute-type
                        :model-value="row.type"
                        :options="typeOptions"
                        :aria-label="translations.type"
                        :disabled="disabled"
                        @update:model-value="(next: unknown) => setType(row, next)"
                    />
                </div>
                <div class="min-w-0 flex-1">
                    <VCFormSelect
                        v-if="row.type === 'boolean'"
                        data-attribute-value
                        :model-value="row.flag ? 'true' : 'false'"
                        :options="booleanOptions"
                        :aria-label="translations.value"
                        :disabled="disabled"
                        @update:model-value="(next: unknown) => { row.flag = next === 'true'; }"
                    />
                    <VCFormTextarea
                        v-else-if="row.type === 'json'"
                        v-model="row.text"
                        class="font-mono text-sm"
                        data-attribute-value
                        :rows="2"
                        :placeholder="translations.value"
                        :aria-label="translations.value"
                        :aria-invalid="!!state.issues[row.id]?.value"
                        :disabled="disabled"
                    />
                    <VCFormInput
                        v-else
                        v-model="row.text"
                        data-attribute-value
                        :inputmode="row.type === 'number' ? 'decimal' : undefined"
                        :placeholder="translations.value"
                        :aria-label="translations.value"
                        :aria-invalid="!!state.issues[row.id]?.value"
                        :disabled="disabled"
                    />
                </div>
                <VCButton
                    type="button"
                    size="sm"
                    color="neutral"
                    variant="outline"
                    class="h-9.5 w-9.5 shrink-0 px-0"
                    data-attribute-remove
                    :aria-label="translations.remove"
                    :title="translations.remove"
                    :disabled="disabled"
                    @click.prevent="remove(row.id)"
                >
                    <template #leading>
                        <VCIcon name="fa6-solid:trash" />
                    </template>
                </VCButton>
            </div>
            <p
                v-for="message in readMessages(row)"
                :key="message"
                class="text-sm text-error-600"
                data-attribute-issue
            >
                {{ message }}
            </p>
        </div>
        <p
            v-if="state.tooMany"
            class="text-sm text-error-600"
            data-attribute-issue
        >
            {{ translations.attributesMax }}
        </p>
        <div>
            <VCButton
                type="button"
                size="sm"
                color="neutral"
                variant="outline"
                data-attribute-add
                :disabled="disabled || !canAdd"
                @click.prevent="add"
            >
                <template #leading>
                    <VCIcon name="fa6-solid:plus" />
                </template>
                {{ translations.add }}
            </VCButton>
        </div>
    </div>
</template>
