/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import { DecisionStrategy } from '@authup/kit';
import type { CompositePolicyValue } from './types.ts';

export class CompositePolicyValidator extends Container<CompositePolicyValue> {
    override initialize() {
        super.initialize();

        this.mount(
            'decisionStrategy',
            { optional: true },
            createValidator(
                z.enum(DecisionStrategy)
                    .or(z.null())
                    .or(z.undefined())
                    .optional(),
            ),
        );

        this.mount(
            'children',
            createValidator(
                z.array(z.looseObject({ type: z.string().min(1) })),
            ),
        );

        this.mount(
            'invert',
            { optional: true },
            createValidator(
                z.boolean()
                    .or(z.null())
                    .or(z.undefined())
                    .optional(),
            ),
        );
    }
}
