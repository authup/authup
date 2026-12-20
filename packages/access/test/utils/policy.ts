/*
 * Copyright (c) 2024-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { BuiltInPolicyTypeMap, PolicyWithType } from '../../src/index.ts';

/**
 * A built-in policy as data, with its options type-checked for the type.
 */
export function typedPolicy<
    K extends keyof BuiltInPolicyTypeMap,
    D extends BuiltInPolicyTypeMap<any>[K],
>(
    type: K,
    data: D,
) : PolicyWithType<D, K> {
    return {
        ...data,
        type,
    };
}
