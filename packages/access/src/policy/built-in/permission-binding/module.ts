/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IPolicyEvaluator, PolicyEvaluationResult } from '../../evaluation/index.ts';
import { maybeInvertPolicyOutcome } from '../../evaluation/invert.ts';
import { BuiltInPolicyType } from '../constants.ts';
import { PermissionBindingPolicyValidator } from './validator.ts';

export class PermissionBindingPolicyEvaluator implements IPolicyEvaluator {
    protected validator: PermissionBindingPolicyValidator;

    constructor() {
        this.validator = new PermissionBindingPolicyValidator();
    }

    requires() : string[] {
        // IDENTITY is deliberately NOT declared: this evaluator reads no
        // identity. The identity-aware evaluator reports a missing identity as
        // not evaluable, which the pre-gate never permits; declared, it would
        // be a pending the pre-gate permits.
        return [BuiltInPolicyType.PERMISSION_BINDING];
    }

    async evaluate(value: Record<string, any>): Promise<PolicyEvaluationResult> {
        const policy = await this.validator.run(value);

        // todo: this must be changed when the permission-checker not only checks owned permissions.
        return { success: maybeInvertPolicyOutcome(true, policy.invert) };
    }
}
