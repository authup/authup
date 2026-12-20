/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import type { BasePolicy } from '../../../src/index.ts';
import { ErrorCode } from '@authup/errors';
import { DecisionStrategy } from '@authup/kit';
import {
    BuiltInPolicyType,
    LocalPolicyDecisionPoint,
    PolicyData,
    PolicyEngine,
    defineAttributesPolicy,
    definePolicyEvaluationContext,
    definePolicyWithType,
} from '../../../src/index.ts';
import { PolicyDefaultEvaluators } from '../../../src/policy/built-in/defaults.ts';

type User = {
    id: string,
    name: string,
};

describe('src/policy', () => {
    let enforcer : PolicyEngine;

    let compositePolicy : BasePolicy;

    beforeAll(() => {
        enforcer = new PolicyEngine({ decisionPoints: [new LocalPolicyDecisionPoint(PolicyDefaultEvaluators)] });

        const attributePolicy = definePolicyWithType(
            BuiltInPolicyType.ATTRIBUTES,
            defineAttributesPolicy<User>({ query: { name: { $eq: 'admin' } } }),
        );

        const attributeNamesPolicy = definePolicyWithType(
            BuiltInPolicyType.ATTRIBUTE_NAMES,
            { names: ['name'] },
        );

        compositePolicy = definePolicyWithType(
            BuiltInPolicyType.COMPOSITE,
            {
                decisionStrategy: DecisionStrategy.UNANIMOUS,
                children: [
                    attributePolicy,
                    attributeNamesPolicy,
                ],
            },
        );
    });

    it('should evaluate with valid data', async () => {
        const outcome = await enforcer.evaluate(compositePolicy, definePolicyEvaluationContext({ data: new PolicyData({ attributes: { name: 'admin' } }) }));

        expect(outcome.success).toBeTruthy();
    });

    it('should evaluate with invalid data', async () => {
        let outcome = await enforcer.evaluate(compositePolicy, definePolicyEvaluationContext({
            data: new PolicyData({
                [BuiltInPolicyType.ATTRIBUTES]: {
                    id: 'foo',
                    name: 'admin',
                },
            }),
        }));

        expect(outcome.success).toBeFalsy();

        outcome = await enforcer.evaluate(compositePolicy, definePolicyEvaluationContext({ data: new PolicyData({ attributes: { name: 'foo' } }) }));
        expect(outcome.success).toBeFalsy();
    });

    describe('evaluator isolation', () => {
        // Two applications in one process each build their own engine from the
        // shared PolicyDefaultEvaluators constant. A registration must stay
        // inside the engine that made it, or the newest one silently rebinds
        // the policy type for every other engine in the process.
        const CUSTOM_TYPE = 'custom-isolation-probe';

        const probeEvaluator = {
            async evaluate() {
                return { success: true };
            },
        };

        const probePolicy = { type: CUSTOM_TYPE } as BasePolicy;

        it('should not write a registration back onto the supplied evaluators', () => {
            const decisionPoint = new LocalPolicyDecisionPoint(PolicyDefaultEvaluators);

            decisionPoint.registerEvaluator(CUSTOM_TYPE, probeEvaluator);

            expect(CUSTOM_TYPE in PolicyDefaultEvaluators).toBeFalsy();
        });

        it('should keep sibling engines built from the same defaults independent', async () => {
            const first = new PolicyEngine({ decisionPoints: [new LocalPolicyDecisionPoint(PolicyDefaultEvaluators)] });
            const secondDecisionPoint = new LocalPolicyDecisionPoint(PolicyDefaultEvaluators);
            const second = new PolicyEngine({ decisionPoints: [secondDecisionPoint] });

            secondDecisionPoint.registerEvaluator(CUSTOM_TYPE, probeEvaluator);

            const registered = await second.evaluate(probePolicy, definePolicyEvaluationContext({ data: new PolicyData({}) }));

            expect(registered.success).toBeTruthy();

            // The sibling never registered the type, so it must still fail
            // closed instead of borrowing the other engine's evaluator.
            const foreign = await first.evaluate(probePolicy, definePolicyEvaluationContext({ data: new PolicyData({}) }));

            expect(foreign.success).toBeFalsy();
        });
    });

    describe('decision points', () => {
        const unknown = { type: 'unknown-type' } as BasePolicy;
        const ctx = () => definePolicyEvaluationContext({ data: new PolicyData({}) });

        const recording = (answer: boolean | undefined) => {
            const calls : BasePolicy[] = [];

            return {
                calls,
                async decide(policy: BasePolicy) {
                    calls.push(policy);

                    return typeof answer === 'boolean' ? { success: answer } : undefined;
                },
            };
        };

        it('should ask the next decision point only for a node without an evaluator', async () => {
            const next = recording(true);
            const engine = new PolicyEngine({ decisionPoints: [new LocalPolicyDecisionPoint(PolicyDefaultEvaluators), next] });

            const settled = await engine.evaluate(
                { type: BuiltInPolicyType.IDENTITY, types: ['client'] } as BasePolicy,
                definePolicyEvaluationContext({ data: new PolicyData({ [BuiltInPolicyType.IDENTITY]: { type: 'user', id: 'u1' } }) }),
            );

            expect(settled.success).toBe(false);
            expect(next.calls).toHaveLength(0);

            await expect(engine.evaluate(unknown, ctx())).resolves.toEqual({ success: true });
            expect(next.calls).toEqual([unknown]);
        });

        it('should skip an abstaining decision point and keep the last result when none decides', async () => {
            const abstaining = recording(undefined);
            const deciding = recording(false);

            const decided = new PolicyEngine({ decisionPoints: [new LocalPolicyDecisionPoint(), abstaining, deciding] });

            await expect(decided.evaluate(unknown, ctx())).resolves.toEqual({ success: false });

            const undecided = new PolicyEngine({ decisionPoints: [new LocalPolicyDecisionPoint(), recording(undefined)] });
            const result = await undecided.evaluate(unknown, ctx());

            expect(result.unevaluable).toBe(true);
            expect(result.issues?.[0]?.code).toEqual(ErrorCode.POLICY_EVALUATOR_NOT_FOUND);
        });
    });

    describe('data-availability gate (tri-state)', () => {
        const identityData = {
            type: 'user',
            id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
            realmId: 'c641912c-21e5-4cb4-84b6-169e2b2bb023',
        };

        it('should return pending when a required data key is absent', async () => {
            const policy = definePolicyWithType(BuiltInPolicyType.IDENTITY, { types: ['user'] });

            const outcome = await enforcer.evaluate(policy, definePolicyEvaluationContext());

            expect(outcome.success).toBeFalsy();
            expect(outcome.pending).toBeTruthy();
            expect(outcome.issues).toHaveLength(1);
        });

        it('should not apply invert to a pending result', async () => {
            const policy = definePolicyWithType(BuiltInPolicyType.IDENTITY, {
                types: ['user'],
                invert: true,
            });

            const outcome = await enforcer.evaluate(policy, definePolicyEvaluationContext());

            expect(outcome.success).toBeFalsy();
            expect(outcome.pending).toBeTruthy();
        });

        it('should settle when the required data key is present', async () => {
            const policy = definePolicyWithType(BuiltInPolicyType.IDENTITY, { types: ['user'] });
            const data = new PolicyData({ [BuiltInPolicyType.IDENTITY]: identityData });

            const outcome = await enforcer.evaluate(policy, definePolicyEvaluationContext({ data }));

            expect(outcome.success).toBeTruthy();
            expect(outcome.pending).toBeFalsy();
        });

        // The issue #3286 regression: NOT(attributes AND identity) with a satisfying
        // identity and no attributes yet. Masking attributes to true would evaluate
        // NOT(identity) and produce a spurious settled deny — the tree must stay pending.
        it('should stay pending under inversion instead of settling a masked deny', async () => {
            const policy = definePolicyWithType(BuiltInPolicyType.COMPOSITE, {
                invert: true,
                decisionStrategy: DecisionStrategy.UNANIMOUS,
                children: [
                    definePolicyWithType(
                        BuiltInPolicyType.ATTRIBUTES,
                        defineAttributesPolicy<User>({ query: { name: { $eq: 'admin' } } }),
                    ),
                    definePolicyWithType(BuiltInPolicyType.IDENTITY, { types: ['user'] }),
                ],
            });

            const data = new PolicyData({ [BuiltInPolicyType.IDENTITY]: identityData });

            const outcome = await enforcer.evaluate(policy, definePolicyEvaluationContext({ data }));

            expect(outcome.success).toBeFalsy();
            expect(outcome.pending).toBeTruthy();

            // full bag, attributes fail: NOT(false AND true) => allow
            const allowed = await enforcer.evaluate(policy, definePolicyEvaluationContext({
                data: new PolicyData({
                    [BuiltInPolicyType.IDENTITY]: identityData,
                    [BuiltInPolicyType.ATTRIBUTES]: { name: 'guest' },
                }),
            }));

            expect(allowed.success).toBeTruthy();
            expect(allowed.pending).toBeFalsy();

            // full bag, attributes match: NOT(true AND true) => deny (settled)
            const denied = await enforcer.evaluate(policy, definePolicyEvaluationContext({
                data: new PolicyData({
                    [BuiltInPolicyType.IDENTITY]: identityData,
                    [BuiltInPolicyType.ATTRIBUTES]: { name: 'admin' },
                }),
            }));

            expect(denied.success).toBeFalsy();
            expect(denied.pending).toBeFalsy();
        });
    });
});
