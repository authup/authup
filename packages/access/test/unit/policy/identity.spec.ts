/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import type { IdentityPolicyValue } from '../../../src/index.ts';
import {
    BuiltInPolicyType,
    IdentityPolicyEvaluator,
    PolicyData,
    definePolicyEvaluationContext,
} from '../../../src/index.ts';

describe('src/policy/identity', () => {
    it('should permit due defined identity', async () => {
        const policy : IdentityPolicyValue = { types: [] };

        const evaluator = new IdentityPolicyEvaluator();

        const outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({
            data: new PolicyData({
                [BuiltInPolicyType.IDENTITY]: {
                    type: 'user',
                    id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
                    realmId: 'c641912c-21e5-4cb4-84b6-169e2b2bb023',
                },
            }),
        }));

        expect(outcome.success).toBeTruthy();
    });

    it('should permit due matching type', async () => {
        const policy : IdentityPolicyValue = { types: ['user'] };

        const evaluator = new IdentityPolicyEvaluator();

        const outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({
            data: new PolicyData({
                [BuiltInPolicyType.IDENTITY]: {
                    type: 'user',
                    id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
                    realmName: 'master',
                },
            }),
        }));

        expect(outcome.success).toBeTruthy();
    });

    it('should not permit due non matching type', async () => {
        const policy : IdentityPolicyValue = { types: ['foo'] };

        const evaluator = new IdentityPolicyEvaluator();

        const outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({
            data: new PolicyData({
                [BuiltInPolicyType.IDENTITY]: {
                    type: 'user',
                    id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
                    realmId: 'c641912c-21e5-4cb4-84b6-169e2b2bb023',
                },
            }),
        }));

        expect(outcome.success).toBeFalsy();
    });

    it('should not permit due non defined identity', async () => {
        const policy : IdentityPolicyValue = { types: [] };

        const evaluator = new IdentityPolicyEvaluator();

        const outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext());

        expect(outcome.success).toBeFalsy();
    });
});
