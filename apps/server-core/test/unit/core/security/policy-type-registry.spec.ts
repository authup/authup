/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { Container } from 'validup';
import {
    BuiltInPolicyType,
    IdentityPermissionBindingPolicyEvaluator,
    PolicyData,
    PolicyDefaultEvaluators,
    PolicyDefaultValidators,
    definePolicyEvaluationContext,
    definePolicyType,
} from '@authup/access';
import { PolicyEngine, PolicyTypeRegistry, createLocalPolicyDecisionPoint } from '../../../../src/core/index.ts';

const defineAlways = (type: string) => definePolicyType({
    type,
    validator: new Container(),
    evaluator: { evaluate: async () => ({ success: true }) },
});

describe('core/security/policy/registry', () => {
    it('should hold exactly the built-in types by default', () => {
        const registry = new PolicyTypeRegistry();

        expect(registry.validators).toEqual({ ...PolicyDefaultValidators });
        expect(registry.evaluators).toEqual({ ...PolicyDefaultEvaluators });
        expect(registry.getAll().every((definition) => registry.isBuiltIn(definition.type))).toBe(true);
    });

    it('should add a custom type next to the built-ins', () => {
        const registry = new PolicyTypeRegistry([defineAlways('always')]);

        expect(registry.get('always')).toBeDefined();
        expect(registry.isBuiltIn('always')).toBe(false);
        expect(Object.keys(registry.validators)).toContain('always');
        expect(Object.keys(registry.evaluators)).toContain('always');
    });

    it('should refuse a custom type shadowing a built-in or another custom type', () => {
        expect(() => new PolicyTypeRegistry([defineAlways(BuiltInPolicyType.ATTRIBUTES)])).toThrow(/more than once/);
        expect(() => new PolicyTypeRegistry([defineAlways('always'), defineAlways('always')])).toThrow(/more than once/);
    });

    it('should not let a decision point registration reach the registry', () => {
        const registry = new PolicyTypeRegistry();
        const decisionPoint = createLocalPolicyDecisionPoint(registry);

        decisionPoint.registerEvaluator('always', { evaluate: async () => ({ success: true }) });

        expect(registry.evaluators).not.toHaveProperty('always');
        expect(registry.evaluators[BuiltInPolicyType.PERMISSION_BINDING])
            .not.toBeInstanceOf(IdentityPermissionBindingPolicyEvaluator);
    });

    it('should evaluate a custom type through the server engine', async () => {
        const engine = new PolicyEngine(new PolicyTypeRegistry([defineAlways('always')]));

        const ctx = () => definePolicyEvaluationContext({ data: new PolicyData() });

        await expect(engine.evaluate({ type: 'always' }, ctx())).resolves.toMatchObject({ success: true });
        await expect(new PolicyEngine(new PolicyTypeRegistry()).evaluate({ type: 'always' }, ctx()))
            .resolves.toMatchObject({ success: false });
    });
});
