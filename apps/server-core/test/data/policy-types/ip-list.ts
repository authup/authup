/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyEvaluationContext } from '@authup/access';
import { definePolicyType } from '@authup/access';
import { createValidator } from '@validup/zod';
import { defineSchema } from 'validup';
import { z } from 'zod';

export default definePolicyType({
    type: 'ipList',
    validator: defineSchema()
        .mount('ips', createValidator(z.array(z.string()).min(1)))
        .mount('note', { optional: true }, createValidator(z.string()))
        .build(),
    evaluator: {
        evaluate: async (value: Record<string, any>, ctx: PolicyEvaluationContext) => ({ success: Array.isArray(value.ips) && value.ips.includes(ctx.data.get('ip')) }),
        requires: () => ['ip'],
    },
    data: { ip: { kind: 'value', schema: { type: 'string' } } },
});
