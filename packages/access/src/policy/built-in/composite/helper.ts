/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyConfig } from '../../types.ts';
import { BuiltInPolicyType } from '../constants.ts';
import type { CompositePolicyValue } from './types.ts';

export function isCompositePolicy(
    input: PolicyConfig,
) : input is PolicyConfig<string, CompositePolicyValue> {
    return input.type === BuiltInPolicyType.COMPOSITE;
}
