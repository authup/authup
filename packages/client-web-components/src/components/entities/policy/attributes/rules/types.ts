/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyDataFieldKind } from '../../data/types.ts';

export type AttributesRuleOperator = 'eq' | 'ne' | 'in' | 'nin' | 'gt' | 'gte' | 'lt' | 'lte' |
'exists' | 'startsWith' | 'endsWith' | 'contains';

export type AttributesRuleCombinator = 'and' | 'or';

export type AttributesRule = {
    kind: 'rule',
    id: string,
    field: string,
    operator: AttributesRuleOperator,
    /** `undefined` while nothing is entered. */
    value: unknown,
};

export type AttributesRuleGroup = {
    kind: 'group',
    id: string,
    combinator: AttributesRuleCombinator,
    children: AttributesRuleNode[],
};

export type AttributesRuleNode = AttributesRule | AttributesRuleGroup;

/** A field the rules offer, with how its value is entered. */
export type AttributesRuleField = {
    key: string,
    kind: PolicyDataFieldKind,
    values?: string[],
};

/** What the rule components share: the fields, the labels and the edits. */
export type AttributesRulesContext = {
    fields: () => AttributesRuleField[],
    translations: Record<string, string>,
    add: (groupId: string, node: AttributesRuleNode) => void,
    update: (id: string, patch: Partial<Omit<AttributesRule, 'kind' | 'id'>> | Partial<Pick<AttributesRuleGroup, 'combinator'>>) => void,
    /** Whether a rule was changed since the query was read; an untouched rule keeps its stored value. */
    edited: (id: string) => boolean,
    remove: (id: string) => void,
    ungroup: (id: string) => void,
};
