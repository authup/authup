/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import type { TimePolicyValue } from './types.ts';
import { TimePolicyInterval } from './constants.ts';

export class TimePolicyValidator extends Container<TimePolicyValue> {
    override initialize() {
        super.initialize();

        this.mount('dayOfWeek', { optional: true }, createValidator(
            z.number()
                .min(0).max(6)
                .or(z.null())
                .or(z.undefined())
                .optional(),
        ));
        this.mount('dayOfMonth', { optional: true }, createValidator(
            z.number()
                .min(1)
                .max(31)
                .or(z.null())
                .or(z.undefined())
                .optional(),
        ));
        this.mount('dayOfYear', { optional: true }, createValidator(
            z.number()
                .min(1)
                .max(365)
                .or(z.null())
                .or(z.undefined())
                .optional(),
        ));

        this.mount('start', { optional: true }, createValidator(
            z.date()
                .or(z.iso.datetime())
                .or(z.iso.time())
                .or(z.number())
                .or(z.null())
                .or(z.undefined())
                .optional(),
        ));
        this.mount('end', { optional: true }, createValidator(
            z.date()
                .or(z.iso.datetime())
                .or(z.iso.time())
                .or(z.number())
                .or(z.null())
                .or(z.undefined())
                .optional(),
        ));

        this.mount(
            'interval',
            { optional: true },
            createValidator(
                z.enum(TimePolicyInterval)
                    .or(z.null())
                    .or(z.undefined())
                    .optional(),
            ),
        );

        this.mount(
            'invert',
            { optional: true },
            createValidator(
                z.boolean()
                    .or(z.undefined())
                    .or(z.null())
                    .optional(),
            ),
        );
    }
}
