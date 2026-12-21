/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { DecisionStrategy } from '@authup/kit';
import type { BasePolicy } from '../../types.ts';

export interface CompositePolicy extends BasePolicy<string, Record<never, never>> {
    /**
     * How to decide if a policy evaluates to true.
     */
    decisionStrategy?: `${DecisionStrategy}`,
    /**
     * Child policies.
     */
    children: BasePolicy[],
}
