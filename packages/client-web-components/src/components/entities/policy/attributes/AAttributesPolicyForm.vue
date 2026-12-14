<!--
  Copyright (c) 2026.
  Author Peter Placzek (tada5hi)
  For the full copyright and license information,
  view the LICENSE file that was distributed with this source code.
-->

<script lang="ts">
import type { AttributesPolicy } from '@authup/access';
import {
    onChange,
    useTranslations,
    useUpdatedAt,
} from '@authup/client-web-kit';
import type { Policy } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationClientKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { isObject } from '@authup/kit';
import { IFieldValidation } from '@ilingo/validup-vue';
import { useValidup } from '@validup/vue';
import { createValidator } from '@validup/zod';
import { VCButton } from '@vuecs/button';
import { VCFormGroup, VCFormTextarea } from '@vuecs/forms';
import { Container } from 'validup';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    ref,
    watch,
} from 'vue';
import { z } from 'zod';
import APolicyResourceSelect from '../resource/APolicyResourceSelect.vue';
import { usePolicyResourceFields } from '../resource/composable.ts';
import AAttributesPolicyRuleGroup from './AAttributesPolicyRuleGroup.vue';
import {
    createAttributesRule,
    createAttributesRuleGroup,
    findAttributesRuleNode,
    parseAttributesRules,
    provideAttributesRulesContext,
    removeAttributesRuleNode,
    serializeAttributesRules,
    ungroupAttributesRuleNode,
} from './rules/index.ts';
import type { AttributesRuleGroup } from './rules/index.ts';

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

type Mode = 'rules' | 'json';

const RULE_TRANSLATION_KEYS : string[] = [
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_RULES,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_JSON,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_ALL_OF,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_ANY_OF,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_GROUP_TYPE,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_ADD_RULE,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_ADD_GROUP,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_UNGROUP,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_REMOVE_GROUP,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_REMOVE_RULE,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_FIELD,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_OPERATOR,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_VALUE,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_VALUE_LIST,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_VALUE_TRUE,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_VALUE_FALSE,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_OPERATOR_EQ,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_OPERATOR_NE,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_OPERATOR_IN,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_OPERATOR_NIN,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_OPERATOR_GT,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_OPERATOR_GTE,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_OPERATOR_LT,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_OPERATOR_LTE,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_OPERATOR_EXISTS,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_OPERATOR_STARTS_WITH,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_OPERATOR_ENDS_WITH,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_OPERATOR_CONTAINS,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_RULES_UNSUPPORTED,
    TranslatorTranslationClientKey.ATTRIBUTES_POLICY_RULES_INCOMPLETE,
];

/**
 * The options of an attributes policy: the resource its query reads and
 * the query, built from rules or written as JSON. A query the rules
 * cannot show opens as JSON.
 */
export default defineComponent({
    components: {
        AAttributesPolicyRuleGroup,
        APolicyResourceSelect,
        IFieldValidation,
        VCButton,
        VCFormGroup,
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
        const mode = ref<Mode>('rules');
        const unsupported = ref(false);
        const rules = ref<AttributesRuleGroup>(createAttributesRuleGroup('and', [createAttributesRule()]));

        const writeRules = () => {
            if (mode.value === 'rules') {
                v.fields.query.$model.value = serializeAttributesRules(rules.value);
            }
        };

        watch(rules, writeRules, { deep: true });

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

        const setResource = (value: string | null) => {
            v.fields.resource.$model.value = value;
        };

        const setMode = (next: Mode) => {
            if (next === mode.value) {
                return;
            }

            if (next === 'json') {
                const query = serializeAttributesRules(rules.value);

                // an unfinished draft has no JSON form: older text must not stand in for it
                if (!query && rulesIncomplete.value) {
                    return;
                }

                text.value = query ? JSON.stringify(query, null, 2) : '';

                mode.value = 'json';
                unsupported.value = false;
                setText(text.value);

                return;
            }

            if (text.value.trim() === '') {
                rules.value = createAttributesRuleGroup('and', [createAttributesRule()]);
            } else {
                let value : unknown;

                try {
                    value = JSON.parse(text.value);
                } catch {
                    value = undefined;
                }

                const parsed = parseAttributesRules(value);

                if (!parsed) {
                    unsupported.value = true;

                    return;
                }

                rules.value = parsed;
            }

            mode.value = 'rules';
            unsupported.value = false;
            writeRules();
        };

        const assign = (entity: Partial<Policy> = {}) => {
            const options = entity as Partial<AttributesPolicy>;

            setResource(typeof options.resource === 'string' ? options.resource : null);

            const query = isObject(options.query) ? options.query : null;
            const parsed = query ? parseAttributesRules(query) : createAttributesRuleGroup('and', [createAttributesRule()]);

            text.value = query ? JSON.stringify(query, null, 2) : '';
            unsupported.value = !parsed;

            if (parsed) {
                mode.value = 'rules';
                rules.value = parsed;
                writeRules();
            } else {
                mode.value = 'json';
                setText(text.value);
            }
        };

        const updatedAt = useUpdatedAt(() => props.entity as Policy);

        onChange(updatedAt, () => assign(props.entity));

        assign(props.entity);

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTES_POLICY_RESOURCE },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTES_POLICY_RESOURCE_HINT },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTES_POLICY_QUERY },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.ATTRIBUTES_POLICY_QUERY_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK_DATA_INVALID },
            ...RULE_TRANSLATION_KEYS.map((key) => ({ namespace: TranslatorTranslationNamespace.CLIENT, key })),
        ]);

        // an empty query blocks the submit without a message: nothing was entered yet
        const queryInvalid = computed(() => mode.value === 'json' &&
            text.value.trim() !== '' &&
            v.fields.query.$model.value === null);

        // an untouched first rule blocks the submit without a message too
        const rulesIncomplete = computed(() => {
            if (mode.value !== 'rules' || v.fields.query.$model.value !== null) {
                return false;
            }

            const [first] = rules.value.children;

            return rules.value.children.length !== 1 ||
                first?.kind !== 'rule' ||
                first.field.trim() !== '' ||
                first.value !== undefined;
        });

        const fields = usePolicyResourceFields(() => v.fields.resource.$model.value);

        provideAttributesRulesContext({
            fields: () => fields.value,
            translations,
            add: (groupId, node) => {
                const group = findAttributesRuleNode(rules.value, groupId);

                if (group?.kind === 'group') {
                    group.children.push(node);
                }
            },
            update: (id, patch) => {
                const node = findAttributesRuleNode(rules.value, id);

                if (node) {
                    Object.assign(node, patch);
                }
            },
            remove: (id) => removeAttributesRuleNode(rules.value, id),
            ungroup: (id) => ungroupAttributesRuleNode(rules.value, id),
        });

        return {
            mode,
            queryInvalid,
            rules,
            rulesIncomplete,
            setMode,
            unsupported,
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
                <APolicyResourceSelect
                    :model-value="v.fields.resource.$model.value"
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
            <div
                class="mb-2 flex gap-1"
                role="group"
            >
                <VCButton
                    type="button"
                    size="xs"
                    :variant="mode === 'rules' ? 'soft' : 'ghost'"
                    :aria-pressed="mode === 'rules'"
                    data-attributes-policy-mode="rules"
                    @click="setMode('rules')"
                >
                    {{ translations.attributesPolicyRules }}
                </VCButton>
                <VCButton
                    type="button"
                    size="xs"
                    :variant="mode === 'json' ? 'soft' : 'ghost'"
                    :aria-pressed="mode === 'json'"
                    data-attributes-policy-mode="json"
                    @click="setMode('json')"
                >
                    {{ translations.attributesPolicyJson }}
                </VCButton>
            </div>
            <template v-if="mode === 'rules'">
                <AAttributesPolicyRuleGroup
                    :group="rules"
                    :root="true"
                />
                <p
                    v-if="rulesIncomplete"
                    class="mt-1 text-sm text-error-600"
                    data-attributes-policy-rules-incomplete
                >
                    {{ translations.attributesPolicyRulesIncomplete }}
                </p>
            </template>
            <template v-else>
                <p
                    v-if="unsupported"
                    class="mb-2 text-sm text-warning-600"
                    data-attributes-policy-rules-unsupported
                >
                    {{ translations.attributesPolicyRulesUnsupported }}
                </p>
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
            </template>
            <template #hint>
                {{ translations.attributesPolicyQueryHint }}
            </template>
        </VCFormGroup>
    </div>
</template>
