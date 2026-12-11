<!--
  Copyright (c) 2026.
  Author Peter Placzek (tada5hi)
  For the full copyright and license information,
  view the LICENSE file that was distributed with this source code.
-->

<script lang="ts">
import { VCButton } from '@vuecs/button';
import { VCFormInput, VCFormSelect } from '@vuecs/forms';
import type { FormOption } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    ref,
    useId,
    watch,
} from 'vue';
import type { PolicyDataFieldKind } from '../data/types.ts';
import {
    formatAttributesRuleValue,
    injectAttributesRulesContext,
    parseAttributesRuleValue,
    readAttributesRuleOperators,
} from './rules/index.ts';
import type { AttributesRule, AttributesRuleOperator } from './rules/index.ts';

const OPERATOR_LABEL_KEYS : Record<AttributesRuleOperator, string> = {
    eq: 'attributesPolicyOperatorEq',
    ne: 'attributesPolicyOperatorNe',
    in: 'attributesPolicyOperatorIn',
    nin: 'attributesPolicyOperatorNin',
    gt: 'attributesPolicyOperatorGt',
    gte: 'attributesPolicyOperatorGte',
    lt: 'attributesPolicyOperatorLt',
    lte: 'attributesPolicyOperatorLte',
    exists: 'attributesPolicyOperatorExists',
    startsWith: 'attributesPolicyOperatorStartsWith',
    endsWith: 'attributesPolicyOperatorEndsWith',
    contains: 'attributesPolicyOperatorContains',
};

function readOperatorShape(operator: AttributesRuleOperator) : 'list' | 'flag' | 'scalar' {
    if (operator === 'in' || operator === 'nin') {
        return 'list';
    }

    return operator === 'exists' ? 'flag' : 'scalar';
}

/**
 * One rule of an attributes policy query: field, operator and value. The
 * field is typed in, with the resource's fields offered; its type picks
 * the operators and how the value is entered.
 */
export default defineComponent({
    components: {
        VCButton,
        VCFormInput,
        VCFormSelect,
        VCIcon,
    },
    props: {
        rule: {
            type: Object as PropType<AttributesRule>,
            required: true,
        },
    },
    setup(props) {
        const context = injectAttributesRulesContext();
        const { translations } = context;

        const fieldsId = `attributes-rule-fields-${useId()}`;

        const kind = computed<PolicyDataFieldKind>(() => {
            const field = context.fields().find((entry) => entry.key === props.rule.field.trim());

            return field ? field.kind : 'json';
        });

        const values = computed(() => context.fields()
            .find((entry) => entry.key === props.rule.field.trim())?.values ?? []);

        const operators = computed(() => readAttributesRuleOperators(kind.value));

        const operatorOptions = computed<FormOption[]>(() => operators.value.map((operator) => ({
            value: operator,
            label: translations[OPERATOR_LABEL_KEYS[operator]] || operator,
        })));

        // the text as typed: a list or a number in progress is no value yet
        const text = ref(formatAttributesRuleValue(props.rule.value));

        const setText = (input: string) => {
            text.value = input;

            context.update(props.rule.id, { value: parseAttributesRuleValue(input, kind.value, props.rule.operator) });
        };

        const setField = (input: string) => {
            context.update(props.rule.id, { field: input });

            if (!operators.value.includes(props.rule.operator)) {
                context.update(props.rule.id, { operator: operators.value[0] });
            }

            setText(text.value);
        };

        const setOperator = (input: unknown) => {
            if (typeof input !== 'string' || !operators.value.includes(input as AttributesRuleOperator)) {
                return;
            }

            const shape = readOperatorShape(props.rule.operator);

            context.update(props.rule.id, { operator: input as AttributesRuleOperator });

            // an operator of the same shape keeps the value: re-reading the text could change it
            if (readOperatorShape(input as AttributesRuleOperator) !== shape) {
                setText(text.value);
            }
        };

        // a schema arriving late changes a field's kind: the value and operator follow it
        watch(kind, () => {
            if (!operators.value.includes(props.rule.operator)) {
                context.update(props.rule.id, { operator: operators.value[0] });
            }

            setText(text.value);
        });

        const choice = computed<'boolean' | 'enum' | null>(() => {
            if (props.rule.operator === 'exists' || kind.value === 'boolean') {
                return 'boolean';
            }

            if (kind.value === 'enum' && (props.rule.operator === 'eq' || props.rule.operator === 'ne')) {
                return 'enum';
            }

            return null;
        });

        const choiceOptions = computed<FormOption[]>(() => {
            if (choice.value === 'boolean') {
                return [
                    { value: 'true', label: translations.attributesPolicyValueTrue },
                    { value: 'false', label: translations.attributesPolicyValueFalse },
                ];
            }

            return values.value.map((value) => ({ value, label: value }));
        });

        const isList = computed(() => props.rule.operator === 'in' || props.rule.operator === 'nin');

        return {
            choice,
            choiceOptions,
            fieldsId,
            isList,
            operatorOptions,
            remove: () => context.remove(props.rule.id),
            setField,
            setOperator,
            setText,
            text,
            translations,
            fields: computed(() => context.fields()),
        };
    },
});
</script>
<template>
    <div
        class="grid grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,1.2fr)_auto] gap-1.5"
        data-attributes-rule
    >
        <div>
            <VCFormInput
                :model-value="rule.field"
                :list="fieldsId"
                :placeholder="translations.attributesPolicyField"
                :aria-label="translations.attributesPolicyField"
                data-attributes-rule-field
                @update:model-value="setField"
            />
            <datalist :id="fieldsId">
                <option
                    v-for="field in fields"
                    :key="field.key"
                    :value="field.key"
                />
            </datalist>
        </div>
        <VCFormSelect
            :model-value="rule.operator"
            :options="operatorOptions"
            :aria-label="translations.attributesPolicyOperator"
            data-attributes-rule-operator
            @update:model-value="setOperator"
        />
        <VCFormSelect
            v-if="choice"
            :model-value="text"
            :options="choiceOptions"
            :aria-label="translations.attributesPolicyValue"
            data-attributes-rule-value
            @update:model-value="setText"
        />
        <VCFormInput
            v-else
            :model-value="text"
            :placeholder="isList ? translations.attributesPolicyValueList : translations.attributesPolicyValue"
            :aria-label="translations.attributesPolicyValue"
            data-attributes-rule-value
            @update:model-value="setText"
        />
        <VCButton
            type="button"
            variant="ghost"
            size="sm"
            :title="translations.attributesPolicyRemoveRule"
            :aria-label="translations.attributesPolicyRemoveRule"
            data-attributes-rule-remove
            @click="remove"
        >
            <template #leading>
                <VCIcon name="fa6-solid:xmark" />
            </template>
        </VCButton>
    </div>
</template>
