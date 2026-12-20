/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import type { DatePolicyValue } from './types.ts';

export class DatePolicyValidator extends Container<DatePolicyValue> {
    override initialize() {
        super.initialize();

        this.mount('start', { optional: true }, createValidator(
            z.date()
                .or(z.iso.date())
                .or(z.number())
                .or(z.null())
                .or(z.undefined())
                .optional(),
        ));
        this.mount('end', { optional: true }, createValidator(
            z.date()
                .or(z.iso.date())
                .or(z.number())
                .or(z.null())
                .or(z.undefined())
                .optional(),
        ));

        this.mount('invert', { optional: true }, createValidator(
            z.boolean()
                .or(z.undefined())
                .or(z.null())
                .optional(),
        ));
    }
}
