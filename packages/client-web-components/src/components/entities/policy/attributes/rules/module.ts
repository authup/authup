/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { toSafeInteger } from '@rapiq/core';
import type { FieldTypeNormalized, SchemaDescription } from '@rapiq/core';
import { readFieldTypeKind } from '../../data/helpers.ts';
import type { PolicyDataFieldKind } from '../../data/types.ts';
import type {
    AttributesRule,
    AttributesRuleCombinator,
    AttributesRuleField,
    AttributesRuleGroup,
    AttributesRuleNode,
    AttributesRuleOperator,
} from './types.ts';

type Primitive = string | number | boolean;

const TYPED_KINDS : PolicyDataFieldKind[] = ['string', 'enum', 'dateTime', 'number', 'integer', 'boolean'];

const OPERATORS : AttributesRuleOperator[] = [
    'eq',
    'ne',
    'in',
    'nin',
    'gt',
    'gte',
    'lt',
    'lte',
    'exists',
    'startsWith',
    'endsWith',
    'contains',
];

function isPlainObject(input: unknown) : input is Record<string, unknown> {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
        return false;
    }

    const prototype = Object.getPrototypeOf(input);

    return prototype === null || prototype === Object.prototype;
}

function isOperatorObject(input: unknown) : input is Record<string, unknown> {
    return isPlainObject(input) && Object.keys(input).every((key) => key.startsWith('$'));
}

function isPrimitive(input: unknown) : input is Primitive {
    return typeof input === 'string' ||
        typeof input === 'boolean' ||
        (typeof input === 'number' && Number.isFinite(input));
}

/**
 * Whether a list survives its comma-joined text: no item may hold a
 * comma, be empty or carry edge whitespace.
 */
function isTextRepresentable(input: unknown) : boolean {
    if (!Array.isArray(input)) {
        return true;
    }

    return input.every((item) => typeof item !== 'string' ||
        (item.length > 0 && !item.includes(',') && item.trim() === item));
}

function isOperator(input: string) : input is AttributesRuleOperator {
    return (OPERATORS as string[]).includes(input);
}

function isOperatorValue(operator: AttributesRuleOperator, value: unknown) : boolean {
    switch (operator) {
        case 'in':
        case 'nin':
            return Array.isArray(value) && value.length > 0 && value.every(isPrimitive);
        case 'exists':
            return typeof value === 'boolean';
        case 'gt':
        case 'gte':
        case 'lt':
        case 'lte':
            return typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value));
        case 'startsWith':
        case 'endsWith':
        case 'contains':
            return typeof value === 'string' && value.length > 0;
        default:
            return value === null || isPrimitive(value);
    }
}

function createId() : string {
    return crypto.randomUUID();
}

export function createAttributesRule(field = '', operator: AttributesRuleOperator = 'eq') : AttributesRule {
    return {
        kind: 'rule',
        id: createId(),
        field,
        operator,
        value: undefined,
    };
}

export function createAttributesRuleGroup(
    combinator: AttributesRuleCombinator = 'and',
    children: AttributesRuleNode[] = [],
) : AttributesRuleGroup {
    return {
        kind: 'group',
        id: createId(),
        combinator,
        children,
    };
}

function readField(path: string, input: unknown) : AttributesRuleNode[] | null {
    if (input === null || isPrimitive(input)) {
        return [{ ...createAttributesRule(path), value: input }];
    }

    if (!isPlainObject(input)) {
        return null;
    }

    const keys = Object.keys(input);

    if (keys.length === 0) {
        return null;
    }

    const nested = keys.every((key) => !key.startsWith('$'));

    if (nested) {
        return readConditions(input, path);
    }

    const output : AttributesRuleNode[] = [];

    for (const key of keys) {
        const operator = key.slice(1);

        if (
            !key.startsWith('$') ||
            !isOperator(operator) ||
            !isOperatorValue(operator, input[key]) ||
            !isTextRepresentable(input[key])
        ) {
            return null;
        }

        output.push({ ...createAttributesRule(path, operator), value: input[key] });
    }

    return output;
}

function readConditions(input: Record<string, unknown>, prefix?: string) : AttributesRuleNode[] | null {
    const output : AttributesRuleNode[] = [];

    for (const [key, value] of Object.entries(input)) {
        if (key === '$and' || key === '$or') {
            if (prefix || !Array.isArray(value) || value.length === 0) {
                return null;
            }

            const children : AttributesRuleNode[] = [];

            for (const element of value) {
                const conditions = isPlainObject(element) ? readConditions(element) : null;

                if (!conditions) {
                    return null;
                }

                if (key === '$and' || conditions.length === 1) {
                    children.push(...conditions);
                } else {
                    children.push(createAttributesRuleGroup('and', conditions));
                }
            }

            if (key === '$and') {
                output.push(...children);
            } else {
                output.push(createAttributesRuleGroup('or', children));
            }

            continue;
        }

        if (key.startsWith('$')) {
            return null;
        }

        const rules = readField(prefix ? `${prefix}.${key}` : key, value);

        if (!rules) {
            return null;
        }

        output.push(...rules);
    }

    return output;
}

/**
 * The rule tree of an attributes policy query, or `null` when the query
 * uses something the rules cannot show (another operator, `$nor`, `$not`,
 * an array operand, `null` outside `eq` / `ne`, no condition at all):
 * such a query is edited as JSON.
 */
export function parseAttributesRules(query: unknown) : AttributesRuleGroup | null {
    if (!isPlainObject(query)) {
        return null;
    }

    const conditions = readConditions(query);

    if (!conditions || conditions.length === 0) {
        return null;
    }

    if (conditions.length === 1 && conditions[0]!.kind === 'group') {
        return conditions[0]!;
    }

    return createAttributesRuleGroup('and', conditions);
}

function isRuleComplete(rule: AttributesRule) : boolean {
    return rule.field.trim().length > 0 && isOperatorValue(rule.operator, rule.value);
}

function writeNode(node: AttributesRuleNode) : Record<string, unknown> | null {
    if (node.kind === 'rule') {
        if (!isRuleComplete(node)) {
            return null;
        }

        const field = node.field.trim();

        return { [field]: node.operator === 'eq' ? node.value : { [`$${node.operator}`]: node.value } };
    }

    if (node.children.length === 0) {
        return null;
    }

    const parts : Record<string, unknown>[] = [];

    for (const child of node.children) {
        const part = writeNode(child);

        if (!part) {
            return null;
        }

        parts.push(part);
    }

    if (node.combinator === 'or') {
        return parts.length === 1 ? parts[0]! : { $or: parts };
    }

    const merged : Record<string, unknown> = {};

    for (const part of parts) {
        for (const [key, value] of Object.entries(part)) {
            if (!Object.hasOwn(merged, key)) {
                merged[key] = value;

                continue;
            }

            // two operators on one field share its object: { age: { $gt, $lt } }
            const previous = merged[key];

            if (!isOperatorObject(previous) || !isOperatorObject(value)) {
                return { $and: parts };
            }

            const overlapping = Object.keys(value).some((operator) => Object.hasOwn(previous, operator));

            if (overlapping) {
                return { $and: parts };
            }

            merged[key] = { ...previous, ...value };
        }
    }

    return merged;
}

/**
 * The query of a rule tree, or `null` while a rule is incomplete or a
 * group is empty. An AND group writes one object unless two of its
 * conditions name the same key, then `$and`.
 */
export function serializeAttributesRules(group: AttributesRuleGroup) : Record<string, unknown> | null {
    return writeNode(group);
}

/** The operators a rule on a field of the given kind offers. */
export function readAttributesRuleOperators(kind: PolicyDataFieldKind) : AttributesRuleOperator[] {
    switch (kind) {
        case 'string':
            return ['eq', 'ne', 'in', 'nin', 'startsWith', 'endsWith', 'contains', 'exists'];
        case 'enum':
            return ['eq', 'ne', 'in', 'nin', 'exists'];
        case 'boolean':
            return ['eq', 'ne', 'exists'];
        case 'dateTime':
            return ['gt', 'gte', 'lt', 'lte', 'eq', 'ne', 'exists'];
        case 'number':
        case 'integer':
            return ['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'in', 'nin', 'exists'];
        default:
            return [...OPERATORS];
    }
}

/**
 * The fields of a resource's schema a rule offers: every listed field
 * (default, allowed, required), typed where the schema declares a type.
 * A wildcard entry (`attributes.*`) is no field; its keys are typed in.
 */
export function buildAttributesRuleFields(schema?: Pick<SchemaDescription, 'fields' | 'types'> | null) : AttributesRuleField[] {
    if (!schema) {
        return [];
    }

    const keys = new Set<string>([
        ...schema.fields?.default ?? [],
        ...schema.fields?.allowed ?? [],
        ...schema.fields?.required ?? [],
    ]);

    return [...keys]
        .filter((key) => !key.includes('*'))
        .sort((a, b) => a.localeCompare(b))
        .map((key) => ({ key, ...readFieldTypeKind(schema.types?.[key] as FieldTypeNormalized | undefined) }));
}

/**
 * How a value is read for an operator: `exists` takes a flag and the
 * string operators take text, whatever the field's kind.
 */
function readValueKind(kind: PolicyDataFieldKind, operator: AttributesRuleOperator) : PolicyDataFieldKind {
    if (operator === 'exists') {
        return 'boolean';
    }

    if (
        (operator === 'startsWith' || operator === 'endsWith' || operator === 'contains') &&
        !TYPED_KINDS.includes(kind)
    ) {
        return 'string';
    }

    return kind;
}

function readItemValue(text: string, kind: PolicyDataFieldKind) : Primitive | null | undefined {
    const trimmed = text.trim();

    if (trimmed.length === 0) {
        return undefined;
    }

    if (kind === 'integer') {
        const value = toSafeInteger(trimmed);

        return value.success ? value.data : undefined;
    }

    if (kind === 'number') {
        const value = Number(trimmed);

        return Number.isFinite(value) ? value : undefined;
    }

    if (kind === 'boolean') {
        if (trimmed === 'true') {
            return true;
        }

        if (trimmed === 'false') {
            return false;
        }

        return undefined;
    }

    if (TYPED_KINDS.includes(kind)) {
        return text;
    }

    // an untyped field takes a JSON literal as that literal, any other text as written
    let value : unknown;

    try {
        value = JSON.parse(trimmed);
    } catch {
        return text;
    }

    if (value === null) {
        return null;
    }

    return isPrimitive(value) ? value : text;
}

function formatItemValue(value: unknown, kind: PolicyDataFieldKind) : string {
    const text = typeof value === 'string' ? value : String(value);

    // a string read back as something else is shown quoted
    if (typeof value === 'string' && readItemValue(text, kind) !== value) {
        return JSON.stringify(value);
    }

    return text;
}

/** A rule's value as its input shows it; a list joined by commas. */
export function formatAttributesRuleValue(
    value: unknown,
    kind: PolicyDataFieldKind = 'json',
    operator: AttributesRuleOperator = 'eq',
) : string {
    if (value === undefined) {
        return '';
    }

    const valueKind = readValueKind(kind, operator);

    if (Array.isArray(value)) {
        return value.map((item) => formatItemValue(item, valueKind)).join(', ');
    }

    return formatItemValue(value, valueKind);
}

/**
 * The value a rule's input text stands for, by the field's kind and the
 * operator: a list for `in` / `nin` (comma separated), a number for a
 * numeric field, a JSON literal or else the text on an untyped field.
 * `undefined` when the text is no such value.
 */
export function parseAttributesRuleValue(
    text: string,
    kind: PolicyDataFieldKind,
    operator: AttributesRuleOperator,
) : unknown {
    const valueKind = readValueKind(kind, operator);

    if (operator === 'in' || operator === 'nin') {
        const items = text.split(',').map((item) => readItemValue(item.trim(), valueKind));

        const complete = items.every((item) => item !== undefined);

        return complete ? items : undefined;
    }

    return readItemValue(text, valueKind);
}

/** The kind of a rule's field among the given fields; `json` when unlisted. */
export function readAttributesRuleFieldKind(fields: AttributesRuleField[], field: string) : PolicyDataFieldKind {
    const key = field.trim();

    return fields.find((entry) => entry.key === key)?.kind ?? 'json';
}

/**
 * A rule as a field of the given kind reads it: an operator the kind
 * offers, and the value its own text gives back under the kind.
 */
export function retypeAttributesRule(rule: AttributesRule, kind: PolicyDataFieldKind) : AttributesRule {
    const operators = readAttributesRuleOperators(kind);
    const operator = operators.includes(rule.operator) ? rule.operator : operators[0]!;

    return {
        ...rule,
        operator,
        value: rule.value === undefined ?
            undefined :
            parseAttributesRuleValue(formatAttributesRuleValue(rule.value, kind, rule.operator), kind, operator),
    };
}

/** A copy of a rule tree with every rule replaced by what the callback returns. */
export function mapAttributesRules(
    group: AttributesRuleGroup,
    fn: (rule: AttributesRule) => AttributesRule,
) : AttributesRuleGroup {
    return {
        ...group,
        children: group.children.map((child) => (child.kind === 'rule' ? fn(child) : mapAttributesRules(child, fn))),
    };
}

function findAttributesRuleSlot(
    group: AttributesRuleGroup,
    id: string,
) : { parent: AttributesRuleGroup, index: number } | null {
    for (let index = 0; index < group.children.length; index++) {
        const child = group.children[index]!;

        if (child.id === id) {
            return { parent: group, index };
        }

        if (child.kind === 'group') {
            const slot = findAttributesRuleSlot(child, id);

            if (slot) {
                return slot;
            }
        }
    }

    return null;
}

/** Remove a rule or a group, with everything in it, from the tree. */
export function removeAttributesRuleNode(root: AttributesRuleGroup, id: string) : void {
    const slot = findAttributesRuleSlot(root, id);

    if (slot) {
        slot.parent.children.splice(slot.index, 1);
    }
}

/** Replace a group by its children, in its place. */
export function ungroupAttributesRuleNode(root: AttributesRuleGroup, id: string) : void {
    const slot = findAttributesRuleSlot(root, id);
    const node = slot?.parent.children[slot.index];

    if (slot && node?.kind === 'group') {
        slot.parent.children.splice(slot.index, 1, ...node.children);
    }
}

/** The rule or group of the given id, the root included. */
export function findAttributesRuleNode(root: AttributesRuleGroup, id: string) : AttributesRuleNode | null {
    if (root.id === id) {
        return root;
    }

    const slot = findAttributesRuleSlot(root, id);

    return slot ? slot.parent.children[slot.index]! : null;
}

/**
 * Whether the combobox a key event came from has an option highlighted,
 * i.e. the list already knows which entry Enter picks.
 */
export function isAttributesRuleOptionHighlighted(event: unknown) : boolean {
    if (!(event instanceof Event) || !(event.target instanceof Element)) {
        return false;
    }

    return event.target.hasAttribute('aria-activedescendant');
}

/**
 * The options of a field picker: the known keys matching the term, then
 * the term itself when no key is named so (a path the schema does not
 * list). Without a term the chosen keys are offered too, so a chosen key
 * the schema does not list keeps its label.
 */
export function buildAttributesRuleFieldOptions(
    keys: string[],
    term: string,
    chosen: string[] = [],
) : { value: string, label: string }[] {
    const search = term.trim();
    const needle = search.toLowerCase();
    const output = keys.filter((key) => key.toLowerCase().includes(needle));

    if (!search) {
        output.unshift(...chosen.filter((key) => key && !output.includes(key)));
    } else if (!output.includes(search)) {
        output.push(search);
    }

    return output.map((key) => ({ value: key, label: key }));
}

/**
 * Empty the search input a key event came from, through an input event so
 * the combobox reads the change: a name added by Enter starts the next
 * search blank.
 */
export function clearAttributesRuleSearch(event: unknown) : void {
    if (!(event instanceof Event) || !(event.target instanceof HTMLInputElement)) {
        return;
    }

    event.target.value = '';
    event.target.dispatchEvent(new Event('input', { bubbles: true }));
}
