/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import {
    AttributesPolicyEvaluator,
    AttributesPolicyValidator,
    PolicyData,
    definePolicyEvaluationContext,
} from '../../../src/index.ts';
import type { AttributesPolicyValue } from '../../../src/index.ts';

type User = {
    name: string,
    age: number
};

const policy : AttributesPolicyValue<User> = {
    invert: false,
    query: {
        name: { $regex: /t/ },
        age: {
            $lt: 18,
            $gt: 12,
        },
    },
};

const evaluator = new AttributesPolicyEvaluator<User>();

describe('src/policy/attributes', () => {
    it('should succeed with successful predicates', async () => {
        const outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({
            data: new PolicyData({
                attributes: {
                    name: 'Peter',
                    age: 15,
                },
            }),
        }));

        expect(outcome.success).toBeTruthy();
    });

    it('should parse options', async () => {
        const validator = new AttributesPolicyValidator();
        const output = await validator.run({ query: { name: { $eq: 'admin' } } } satisfies AttributesPolicyValue);

        expect(output.query).toBeDefined();
    });

    it('should parse options with unknown', async () => {
        const validator = new AttributesPolicyValidator();
        const input : AttributesPolicyValue & { foo?: string } = {
            query: { name: { $eq: 'admin' } },
            foo: 'bar',
        };
        const output = await validator.run(input) as Partial<AttributesPolicyValue> & { foo?: string };

        expect(output.query).toBeDefined();
        expect(output.foo).toBeUndefined();
    });

    it('should fail with missing context', async () => {
        const outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext());

        expect(outcome.success).toBeFalsy();
    });

    it('should fail with invalid predicate value', async () => {
        const outcome = await evaluator.evaluate(
            policy,
            definePolicyEvaluationContext({
                data: new PolicyData({
                    attributes: {
                        name: 'Peter',
                        age: 28,
                    },
                }),
            }),
        );

        expect(outcome.success).toBeFalsy();
    });

    it('should compare equality case-sensitively', async () => {
        const casePolicy : AttributesPolicyValue<User> = { query: { name: { $eq: 'admin' } } };

        const evaluate = (name: string) => evaluator.evaluate(
            casePolicy,
            definePolicyEvaluationContext({ data: new PolicyData({ attributes: { name, age: 30 } }) }),
        );

        expect((await evaluate('admin')).success).toBeTruthy();
        expect((await evaluate('Admin')).success).toBeFalsy();
        expect((await evaluate('ADMIN')).success).toBeFalsy();
    });

    it('should compare $in membership case-sensitively', async () => {
        const inPolicy : AttributesPolicyValue<User> = { query: { name: { $in: ['admin', 'root'] } } };

        const evaluate = (name: string) => evaluator.evaluate(
            inPolicy,
            definePolicyEvaluationContext({ data: new PolicyData({ attributes: { name, age: 30 } }) }),
        );

        expect((await evaluate('root')).success).toBeTruthy();
        expect((await evaluate('Root')).success).toBeFalsy();
    });

    it('should support $regex as slash-literal string', async () => {
        const regexPolicy : AttributesPolicyValue<User> = { query: { name: { $regex: '/^pet/i' } } };

        const outcome = await evaluator.evaluate(
            regexPolicy,
            definePolicyEvaluationContext({ data: new PolicyData({ attributes: { name: 'Peter', age: 30 } }) }),
        );

        expect(outcome.success).toBeTruthy();
    });

    it('should keep a $regex string that is not a slash literal as the pattern it is', async () => {
        // two slashes inside a plain pattern are not a literal's delimiters:
        // read as one, the pattern lost everything before the first slash
        const regexPolicy : AttributesPolicyValue<User> = { query: { name: { $regex: '^https://trusted.example/' } } };
        const evaluate = (name: string) => evaluator.evaluate(
            regexPolicy,
            definePolicyEvaluationContext({ data: new PolicyData({ attributes: { name, age: 30 } }) }),
        );

        expect((await evaluate('https://trusted.example/path')).success).toBeTruthy();
        expect((await evaluate('https://evil.example//trusted.example')).success).toBeFalsy();
    });

    it.each([
        ['an earlier instant', '2029-12-31T23:59:59.000Z', true],
        ['the same instant in another offset', '2030-01-01T02:00:00.000+02:00', false],
        ['a later instant in an offset that sorts earlier as text', '2029-12-31T23:30:00.000-01:00', false],
    ])('should compare a Date operand with a serialized timestamp as instants: %s', async (_name, createdAt, expected) => {
        const dates = new AttributesPolicyEvaluator<{ createdAt: string }>();

        const outcome = await dates.evaluate(
            { invert: false, query: { createdAt: { $lt: new Date('2030-01-01T00:00:00.000Z') } } },
            definePolicyEvaluationContext({ data: new PolicyData({ attributes: { createdAt } }) }),
        );

        expect(outcome.success).toEqual(expected);
    });

    it('should fail with issue for a malformed query', async () => {
        const malformedPolicy = { query: { name: { $unknownOperator: 'foo' } } } as unknown as AttributesPolicyValue<User>;

        const outcome = await evaluator.evaluate(
            malformedPolicy,
            definePolicyEvaluationContext({ data: new PolicyData({ attributes: { name: 'Peter', age: 30 } }) }),
        );

        expect(outcome.success).toBeFalsy();
        expect(outcome.issues).toBeDefined();
        expect(outcome.issues?.length).toBeGreaterThan(0);
    });
});
