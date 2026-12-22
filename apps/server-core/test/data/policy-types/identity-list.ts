/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityPolicyData, PolicyEvaluationContext } from '@authup/access';
import { BuiltInPolicyType, definePolicy } from '@authup/access';
import { createValidator } from '@validup/zod';
import { defineSchema } from 'validup';
import { z } from 'zod';

/**
 * Decided by the identity alone, which every evaluation of a request
 * carries: a check that supplies no data of its own still reaches a verdict.
 */
export default definePolicy({
    type: 'identityList',
    validator: defineSchema()
        .mount('ids', createValidator(z.array(z.string()).min(1)))
        .build(),
    evaluator: {
        evaluate: async (value: Record<string, any>, ctx: PolicyEvaluationContext) => {
            const identity: IdentityPolicyData | undefined = ctx.data.get(BuiltInPolicyType.IDENTITY);

            return { success: !!identity && Array.isArray(value.ids) && value.ids.includes(identity.id) };
        },
        requires: () => [BuiltInPolicyType.IDENTITY],
    },
});
