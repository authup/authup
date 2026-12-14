/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    PolicyEngine as BasePolicyEngine,
    BuiltInPolicyType,
    IdentityPermissionBindingPolicyEvaluator,
    LocalPolicyDecisionPoint,
} from '@authup/access';
import type { IPolicyTypeRegistry } from './types.ts';

/**
 * The server's decision point: the registry's evaluators, and the binding
 * evaluator, which reads the identity's grants from the policy data
 * (`identity.grants`), so whoever places an identity in the bag loads its
 * grants first: a failed load then surfaces as itself instead of being
 * flattened into a denial inside the engine.
 */
export function createLocalPolicyDecisionPoint(registry: IPolicyTypeRegistry) : LocalPolicyDecisionPoint {
    const decisionPoint = new LocalPolicyDecisionPoint(registry.evaluators);

    decisionPoint.registerEvaluator(BuiltInPolicyType.PERMISSION_BINDING, new IdentityPermissionBindingPolicyEvaluator());

    return decisionPoint;
}

/**
 * The server decides every policy itself: it is the decision point others
 * defer to, so its engine holds the local one alone.
 */
export class PolicyEngine extends BasePolicyEngine {
    constructor(registry: IPolicyTypeRegistry) {
        super({ decisionPoints: [createLocalPolicyDecisionPoint(registry)] });
    }
}
