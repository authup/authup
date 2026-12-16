/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import {
    buildAttributesRuleFields,
    createAttributesRule,
    createAttributesRuleGroup,
    parseAttributesRuleValue,
    parseAttributesRules,
    removeAttributesRuleNode,
    serializeAttributesRules,
    ungroupAttributesRuleNode,
} from '../../../../../src/components/entities/policy/attributes/rules/index.ts';
import type { AttributesRuleGroup, AttributesRuleNode } from '../../../../../src/components/entities/policy/attributes/rules/index.ts';

function strip(node: AttributesRuleNode) : unknown {
    if (node.kind === 'rule') {
        return {
            field: node.field,
            operator: node.operator,
            value: node.value,
        };
    }

    return { combinator: node.combinator, children: node.children.map(strip) };
}

describe('attributes policy rules', () => {
    it('should read nested groups, operators and dotted paths', () => {
        const group = parseAttributesRules({
            active: true,
            $or: [
                { name: { $in: ['alice', 'bob'] } },
                { attributes: { team: 'platform' } },
            ],
            createdAt: { $gt: '2026-01-01' },
        });

        expect(group && strip(group)).toEqual({
            combinator: 'and',
            children: [
                {
                    field: 'active',
                    operator: 'eq',
                    value: true,
                },
                {
                    combinator: 'or',
                    children: [
                        {
                            field: 'name',
                            operator: 'in',
                            value: ['alice', 'bob'],
                        },
                        {
                            field: 'attributes.team',
                            operator: 'eq',
                            value: 'platform',
                        },
                    ],
                },
                {
                    field: 'createdAt',
                    operator: 'gt',
                    value: '2026-01-01',
                },
            ],
        });
    });

    it('should make a root $or the root group and a multi-key $or element an AND group', () => {
        const group = parseAttributesRules({ $or: [{ a: 1, b: 2 }, { c: 3 }] });

        expect(group && strip(group)).toEqual({
            combinator: 'or',
            children: [
                {
                    combinator: 'and',
                    children: [
                        {
                            field: 'a',
                            operator: 'eq',
                            value: 1,
                        },
                        {
                            field: 'b',
                            operator: 'eq',
                            value: 2,
                        },
                    ],
                },
                {
                    field: 'c',
                    operator: 'eq',
                    value: 3,
                },
            ],
        });
    });

    it.each([
        [{ name: { $regex: 'a' } }],
        [{ $nor: [{ a: 1 }] }],
        [{ a: { $not: { $eq: 1 } } }],
        [{ tags: { $elemMatch: { a: 1 } } }],
        [{}],
        [{ a: { $gt: null } }],
        [{ a: [1, 2] }],
        [{ a: { $in: [] } }],
        [{ a: { $gt: 1, b: 2 } }],
        [{ a: { b: { $or: [{ c: 1 }] } } }],
        [[{ a: 1 }]],
        [{ name: { $in: ['Doe, Jane'] } }],
        [{ name: { $nin: [' padded'] } }],
    ])('should refuse a query the rules cannot show: %j', (query) => {
        expect(parseAttributesRules(query)).toBeNull();
    });

    it('should write back a query that reads the same', () => {
        const queries = [
            { active: true, $or: [{ name: { $in: ['alice', 'bob'] } }, { 'attributes.team': 'platform' }] },
            { $or: [{ a: 1, b: 2 }, { c: 3 }] },
            { age: { $gt: 1, $lt: 5 } },
            { name: { $startsWith: 'a' }, email: { $exists: true } },
            { a: null, b: { $ne: null } },
        ];

        for (const query of queries) {
            expect(serializeAttributesRules(parseAttributesRules(query)!)).toEqual(query);
        }
    });

    it('should write $and when two conditions name the same key and cannot share it', () => {
        const group = createAttributesRuleGroup('and', [
            { ...createAttributesRule('a'), value: 1 },
            { ...createAttributesRule('a', 'ne'), value: 2 },
            createAttributesRuleGroup('or', [{ ...createAttributesRule('b'), value: 1 }, { ...createAttributesRule('c'), value: 1 }]),
            createAttributesRuleGroup('or', [{ ...createAttributesRule('d'), value: 1 }, { ...createAttributesRule('e'), value: 1 }]),
        ]);

        expect(serializeAttributesRules(group)).toEqual({
            $and: [
                { a: 1 },
                { a: { $ne: 2 } },
                { $or: [{ b: 1 }, { c: 1 }] },
                { $or: [{ d: 1 }, { e: 1 }] },
            ],
        });
    });

    it('should write nothing while a rule is incomplete or a group is empty', () => {
        expect(serializeAttributesRules(createAttributesRuleGroup('and', [createAttributesRule('a')]))).toBeNull();
        expect(serializeAttributesRules(createAttributesRuleGroup('and', [{ ...createAttributesRule(' '), value: 1 }]))).toBeNull();
        expect(serializeAttributesRules(createAttributesRuleGroup('and', [
            { ...createAttributesRule('a'), value: 1 },
            createAttributesRuleGroup('or'),
        ]))).toBeNull();
        expect(serializeAttributesRules(createAttributesRuleGroup('and'))).toBeNull();
    });

    it('should read a value by the field kind and the operator', () => {
        expect(parseAttributesRuleValue('alice, bob', 'string', 'in')).toEqual(['alice', 'bob']);
        expect(parseAttributesRuleValue('1, x', 'integer', 'in')).toBeUndefined();
        expect(parseAttributesRuleValue('1.5', 'integer', 'eq')).toBeUndefined();
        expect(parseAttributesRuleValue('0x10', 'integer', 'eq')).toBeUndefined();
        expect(parseAttributesRuleValue('9007199254740993', 'integer', 'eq')).toBeUndefined();
        expect(parseAttributesRuleValue(' -5 ', 'integer', 'eq')).toBe(-5);
        expect(parseAttributesRuleValue('1.5', 'number', 'gt')).toBe(1.5);
        expect(parseAttributesRuleValue('false', 'string', 'exists')).toBe(false);
        expect(parseAttributesRuleValue('42', 'json', 'eq')).toBe(42);
        expect(parseAttributesRuleValue('42', 'string', 'eq')).toBe('42');
        expect(parseAttributesRuleValue('"42"', 'json', 'eq')).toBe('42');
        expect(parseAttributesRuleValue('true, x', 'json', 'in')).toEqual([true, 'x']);
        expect(parseAttributesRuleValue('42', 'json', 'contains')).toBe('42');
        expect(parseAttributesRuleValue('', 'string', 'eq')).toBeUndefined();
    });

    it('should remove a node and ungroup a group in its place', () => {
        const inner = createAttributesRuleGroup('or', [
            { ...createAttributesRule('b'), value: 1 },
            { ...createAttributesRule('c'), value: 1 },
        ]);
        const first = { ...createAttributesRule('a'), value: 1 };
        const last = { ...createAttributesRule('d'), value: 1 };
        const root : AttributesRuleGroup = createAttributesRuleGroup('and', [first, inner, last]);

        ungroupAttributesRuleNode(root, inner.id);
        expect(root.children.map((child) => (child.kind === 'rule' ? child.field : child.kind))).toEqual(['a', 'b', 'c', 'd']);

        removeAttributesRuleNode(root, first.id);
        expect(root.children).toHaveLength(3);
    });

    it('should offer the listed fields of a schema, typed, without wildcards', () => {
        expect(buildAttributesRuleFields({
            fields: {
                default: ['name', 'id'],
                allowed: ['active', 'attributes.*'],
                required: ['id', 'realmId'],
            },
            types: {
                name: { type: 'string' },
                active: { type: 'boolean' },
            },
        })).toEqual([
            { key: 'active', kind: 'boolean' },
            { key: 'id', kind: 'json' },
            { key: 'name', kind: 'string' },
            { key: 'realmId', kind: 'json' },
        ]);
    });
});
