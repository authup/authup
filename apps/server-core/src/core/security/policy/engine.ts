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
} from '@authup/access';
import type { IPolicyTypeRegistry } from './types.ts';

export class PolicyEngine extends BasePolicyEngine {
    /**
     * The binding evaluator reads the identity's grants from the policy data
     * (`identity.grants`), so whoever places an identity in the bag loads
     * its grants first: a failed load then surfaces as itself instead of being
     * flattened into a denial inside the engine.
     */
    constructor(registry: IPolicyTypeRegistry) {
        super(registry.evaluators);

        this.registerEvaluator(BuiltInPolicyType.PERMISSION_BINDING, new IdentityPermissionBindingPolicyEvaluator());
    }
}
