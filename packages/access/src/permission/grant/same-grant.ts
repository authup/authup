/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PermissionPolicyBinding } from './types.ts';
import { aggregatePermissionPolicyBindings } from './aggregate.ts';
import { isPermissionPolicyBindingEqual } from './equal.ts';
import { grantDominates } from './dominance.ts';

export function isSameGrant(a: PermissionPolicyBinding, b: PermissionPolicyBinding) : boolean {
    if (!isPermissionPolicyBindingEqual(a, b)) {
        return false;
    }

    const [left] = aggregatePermissionPolicyBindings([a]);
    const [right] = aggregatePermissionPolicyBindings([b]);

    if (!left?.grants[0] || !right?.grants[0]) {
        return false;
    }

    return grantDominates(left.grants[0], right.grants[0]) &&
        grantDominates(right.grants[0], left.grants[0]);
}
