/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Grant } from './types.ts';
import { aggregateGrants } from './aggregate.ts';
import { isGrantEqual } from './equal.ts';
import { grantDominates } from './dominance.ts';

export function isSameGrant(a: Grant, b: Grant) : boolean {
    if (!isGrantEqual(a, b)) {
        return false;
    }

    const [left] = aggregateGrants([a]);
    const [right] = aggregateGrants([b]);

    if (!left?.grants[0] || !right?.grants[0]) {
        return false;
    }

    return grantDominates(left.grants[0], right.grants[0]) &&
        grantDominates(right.grants[0], left.grants[0]);
}
