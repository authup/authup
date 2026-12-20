/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import type { AttributeNamesPolicyValue } from './types.ts';

export class AttributeNamesPolicyValidator extends Container<AttributeNamesPolicyValue> {
    override initialize() {
        super.initialize();

        this.mount(
            'names',
            createValidator(
                z.array(
                    z.string()
                        .min(1)
                        .max(128),
                ),
            ),
        );

        this.mount(
            'resource',
            { optional: true },
            createValidator(
                z.string()
                    .trim()
                    .min(1)
                    .max(64)
                    .or(z.null())
                    .optional(),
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
