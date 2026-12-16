<!--
  Copyright (c) 2026.
  Author Peter Placzek (tada5hi)
  For the full copyright and license information,
  view the LICENSE file that was distributed with this source code.
-->

<script lang="ts">
import { VCButton } from '@vuecs/button';
import { VCFormSelect, useFormGroupLabelledAttrs } from '@vuecs/forms';
import type { FormOption } from '@vuecs/forms';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import AAttributesPolicyRule from './AAttributesPolicyRule.vue';
import {
    createAttributesRule,
    createAttributesRuleGroup,
    injectAttributesRulesContext,
} from './rules/index.ts';
import type { AttributesRuleCombinator, AttributesRuleGroup } from './rules/index.ts';

/**
 * A group of rules: its type ("All of", "Any of") heads a rail along its
 * rules and nested groups, coloured by the type.
 */
export default defineComponent({
    name: 'AAttributesPolicyRuleGroup',
    components: {
        AAttributesPolicyRule,
        VCButton,
        VCFormSelect,
    },
    props: {
        group: {
            type: Object as PropType<AttributesRuleGroup>,
            required: true,
        },
        root: {
            type: Boolean,
            default: false,
        },
    },
    setup(props) {
        const context = injectAttributesRulesContext();
        const { translations } = context;

        const combinatorOptions = computed<FormOption[]>(() => [
            { value: 'and', label: translations.attributesPolicyAllOf },
            { value: 'or', label: translations.attributesPolicyAnyOf },
        ]);

        // The root stands for the one control of the form group around it: it
        // takes the group's label, and its inputs get no id they would share.
        const labelledAttrs = useFormGroupLabelledAttrs();

        const groupAttrs = computed(() => (props.root ?
            labelledAttrs() :
            { 'aria-label': combinatorOptions.value.find((option) => option.value === props.group.combinator)?.label }));

        const setCombinator = (input: unknown) => {
            if (input === 'and' || input === 'or') {
                context.update(props.group.id, { combinator: input as AttributesRuleCombinator });
            }
        };

        return {
            addGroup: () => context.add(props.group.id, createAttributesRuleGroup(
                props.group.combinator === 'and' ? 'or' : 'and',
                [createAttributesRule()],
            )),
            addRule: () => context.add(props.group.id, createAttributesRule()),
            combinatorOptions,
            groupAttrs,
            remove: () => context.remove(props.group.id),
            setCombinator,
            translations,
            ungroup: () => context.ungroup(props.group.id),
        };
    },
});
</script>
<template>
    <div
        class="flex gap-2.5"
        role="group"
        v-bind="groupAttrs"
        :data-attributes-rule-group="group.combinator"
    >
        <div class="flex w-20 flex-none flex-col items-center">
            <VCFormSelect
                :model-value="group.combinator"
                :options="combinatorOptions"
                :aria-label="translations.attributesPolicyGroupType"
                class="text-xs font-semibold"
                data-attributes-rule-group-type
                @update:model-value="setCombinator"
            />
            <div
                class="mt-1 w-0.5 flex-1"
                :class="group.combinator === 'or' ? 'bg-warning-500' : 'bg-fg'"
            />
        </div>
        <div class="flex min-w-0 flex-1 flex-col gap-2">
            <template
                v-for="child in group.children"
                :key="child.id"
            >
                <AAttributesPolicyRuleGroup
                    v-if="child.kind === 'group'"
                    :group="child"
                />
                <AAttributesPolicyRule
                    v-else
                    :rule="child"
                />
            </template>
            <div class="flex flex-wrap gap-3 text-xs">
                <VCButton
                    type="button"
                    variant="link"
                    size="sm"
                    data-attributes-rule-add
                    @click="addRule"
                >
                    {{ translations.attributesPolicyAddRule }}
                </VCButton>
                <VCButton
                    type="button"
                    variant="link"
                    size="sm"
                    data-attributes-rule-add-group
                    @click="addGroup"
                >
                    {{ translations.attributesPolicyAddGroup }}
                </VCButton>
                <template v-if="!root">
                    <VCButton
                        type="button"
                        variant="link"
                        size="sm"
                        data-attributes-rule-ungroup
                        @click="ungroup"
                    >
                        {{ translations.attributesPolicyUngroup }}
                    </VCButton>
                    <VCButton
                        type="button"
                        variant="link"
                        size="sm"
                        color="error"
                        data-attributes-rule-group-remove
                        @click="remove"
                    >
                        {{ translations.attributesPolicyRemoveGroup }}
                    </VCButton>
                </template>
            </div>
        </div>
    </div>
</template>
