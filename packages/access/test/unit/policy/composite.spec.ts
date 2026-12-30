/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { DecisionStrategy } from '@authup/kit';
import type { AnyPolicy } from '../../../src/index.ts';
import {
    BuiltInPolicyType,
    LocalPolicyDecisionPoint,
    PolicyData,
    PolicyEngine,
    definePolicyEvaluationContext,
} from '../../../src/index.ts';
import { PolicyDefaultEvaluators } from '../../../src/policy/built-in/defaults.ts';
import { typedPolicy } from '../../utils/policy.ts';

const engine = new PolicyEngine({ decisionPoints: [new LocalPolicyDecisionPoint(PolicyDefaultEvaluators)] });

// settles true: the identity data below is of type `user`.
const truthy = typedPolicy(BuiltInPolicyType.IDENTITY, { types: ['user'] });

// settles false: the identity data below is not of type `client`.
const falsy = typedPolicy(BuiltInPolicyType.IDENTITY, { types: ['client'] });

const context = () => definePolicyEvaluationContext({
    data: new PolicyData({
        [BuiltInPolicyType.IDENTITY]: {
            type: 'user',
            id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
            realmId: 'c641912c-21e5-4cb4-84b6-169e2b2bb023',
        },
    }),
});

function composite(
    decisionStrategy: `${DecisionStrategy}`,
    children: AnyPolicy[],
    invert?: boolean,
) {
    return typedPolicy(BuiltInPolicyType.COMPOSITE, {
        decisionStrategy,
        children,
        ...(invert ? { invert } : {}),
    });
}

describe('src/policy/composite', () => {
    describe('childless', () => {
        it('should fail closed with a non-empty issue list', async () => {
            const outcome = await engine.evaluate(
                composite(DecisionStrategy.UNANIMOUS, []),
                context(),
            );

            expect(outcome.success).toBeFalsy();
            expect(outcome.pending).toBeFalsy();
            expect(outcome.issues).toBeDefined();
            expect(outcome.issues!.length).toBeGreaterThan(0);
        });
    });

    // An unevaluable child is an unknown that never resolves: it neither counts
    // nor early-returns, and `invert` is never applied to it.
    describe('unevaluable', () => {
        const unevaluable : AnyPolicy = { type: 'unregistered' };

        it('should group the issues of the children like a failure', async () => {
            const outcome = await engine.evaluate(
                composite(DecisionStrategy.AFFIRMATIVE, [falsy, unevaluable]),
                context(),
            );

            expect(outcome.unevaluable).toBeTruthy();
            expect(outcome.condition).toBeUndefined();
            expect(outcome.issues).toHaveLength(1);
        });
    });

    describe('an inverted composite over an attributeNames policy', () => {
        const names = (list: string[], invert?: boolean) => typedPolicy(BuiltInPolicyType.ATTRIBUTE_NAMES, {
            names: list,
            ...(invert ? { invert } : {}),
        });

        const judge = async (policy: AnyPolicy, list: string[], options: { exclude?: string[] } = {}) => {
            const { data } = context();

            data.set(BuiltInPolicyType.ATTRIBUTE_NAMES, list);

            return engine.evaluate(policy, definePolicyEvaluationContext({ data, ...options }));
        };

        const passes = async (policy: AnyPolicy, list: string[]) => (await judge(policy, list)).success;

        it('should judge each name on its own', async () => {
            const policy = composite(DecisionStrategy.UNANIMOUS, [names(['id'])], true);

            expect(await passes(policy, ['id'])).toBe(false);
            expect(await passes(policy, ['name'])).toBe(true);
            // `name` does not make up for the withheld `id`
            expect(await passes(policy, ['id', 'name'])).toBe(false);
            // no name judged is the widest reach
            expect(await passes(policy, [])).toBe(true);
        });

        // Each tree inverted, against its result for a single name: a list of
        // names passes when every name of it does.
        const trees: [string, AnyPolicy][] = [];

        for (const strategy of Object.values(DecisionStrategy)) {
            for (const [label, children] of Object.entries({
                'an allowlist': [names(['id'])],
                'a denylist': [names(['id'], true)],
                'an allowlist and a passing policy': [names(['id']), truthy],
                'an allowlist and a failing policy': [names(['id']), falsy],
                'an allowlist and two policies': [truthy, names(['id']), falsy],
                'a nested composite': [truthy, composite(DecisionStrategy.AFFIRMATIVE, [names(['id']), falsy])],
                'a nested inverted composite': [truthy, composite(DecisionStrategy.UNANIMOUS, [names(['id']), truthy], true)],
            })) {
                trees.push([`${strategy}: ${label}`, composite(strategy, children)]);
            }
        }

        it.each(trees)('should negate the outcome of a single name (%s)', async (_label, policy) => {
            for (const name of ['id', 'name']) {
                expect(await passes({ ...policy, invert: true }, [name])).toBe(!await passes(policy, [name]));
            }
        });

        it.each(trees)('should never reach more with more names (%s)', async (_label, policy) => {
            const inverted = { ...policy, invert: true };

            for (const [some, more] of [[[], ['id']], [[], ['name']], [['id'], ['id', 'name']], [['name'], ['id', 'name']]]) {
                if (await passes(inverted, more!)) {
                    expect(await passes(inverted, some!)).toBe(true);
                }
            }
        });

        it('should stay pending without names, and unevaluable over a child that is', async () => {
            const missing = await engine.evaluate(
                composite(DecisionStrategy.UNANIMOUS, [names(['id'])], true),
                context(),
            );

            expect(missing.pending).toBe(true);

            const broken = await judge(
                composite(DecisionStrategy.UNANIMOUS, [names(['id']), { type: 'unknown' }], true),
                ['id'],
            );

            expect(broken.success).toBe(false);
            expect(broken.unevaluable).toBe(true);
        });

        it.each(['false', 'true', 0, 1])('should not evaluate a child whose own invert is malformed (%j)', async (invert) => {
            const malformed = { ...names(['id']), invert } as unknown as AnyPolicy;

            for (const child of [malformed, { ...composite(DecisionStrategy.UNANIMOUS, [names(['id'])]), invert } as unknown as AnyPolicy]) {
                for (const name of ['id', 'name']) {
                    const outcome = await judge(composite(DecisionStrategy.UNANIMOUS, [child], true), [name]);

                    expect(outcome.success).toBe(false);
                    expect(outcome.unevaluable).toBe(true);
                }
            }
        });

        it('should treat an excluded attributeNames policy as a neutral pass', async () => {
            const outcome = await judge(
                composite(DecisionStrategy.UNANIMOUS, [names(['id']), truthy], true),
                ['name'],
                { exclude: [BuiltInPolicyType.ATTRIBUTE_NAMES] },
            );

            expect(outcome.success).toBe(false);
        });
    });
});
