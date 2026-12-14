/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';

import { ErrorCode } from '@authup/errors';
import type { PermissionPolicyBinding } from '../../../src/index.ts';
import {
    BuiltInPolicyType,
    LocalPolicyDecisionPoint,
    PermissionError,
    PermissionEvaluator,
    PermissionMemoryProvider,
    PolicyDefaultEvaluators,
    PolicyEngine,
    definePolicyData,
    definePolicyWithType,
} from '../../../src/index.ts';

const abilities : PermissionPolicyBinding[] = [
    {
        permission: { name: 'user_edit' },
        policies: [
            definePolicyWithType(BuiltInPolicyType.ATTRIBUTE_NAMES, { names: ['name'] }),
        ],
    },
    { permission: { name: 'user_add' } },
    { permission: { name: 'user_drop' } },
];

const provider = new PermissionMemoryProvider(abilities);
const evaluator = new PermissionEvaluator({
    provider,
    policyEngine: new PolicyEngine({ decisionPoints: [new LocalPolicyDecisionPoint(PolicyDefaultEvaluators)] }),
});

describe('src/ability/manager.ts', () => {
    it('should work with policy', async () => {
        await evaluator.evaluate({
            name: 'user_edit',
            data: definePolicyData({ [BuiltInPolicyType.ATTRIBUTES]: { name: 'admin' } }),
        });
    });

    it('should throw with failing evaluation', async () => {
        expect.assertions(2);

        try {
            await evaluator.evaluate({
                name: 'user_edit',
                data: definePolicyData({ [BuiltInPolicyType.ATTRIBUTES]: { id: '123' } }),
            });
        } catch (e) {
            expect(e).toBeInstanceOf(PermissionError);

            if (e instanceof PermissionError) {
                expect(e.code).toEqual(ErrorCode.PERMISSION_EVALUATION_FAILED);
            }
        }
    });
});
