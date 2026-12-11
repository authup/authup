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
import { RealmScope } from '../../../permission/realm-scope/index.ts';
import type { RealmMatchPolicy } from './types.ts';

export class RealmMatchPolicyValidator extends Container<RealmMatchPolicy> {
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
            'attributeName',
            { optional: true },
            createValidator(
                z.string()
                    .min(3)
                    .or(z.array(z.string().min(3)))
                    .or(z.null())
                    .or(z.undefined())
                    .optional(),
            ),
        );
        this.mount(
            'attributeNameStrict',
            { optional: true },
            createValidator(
                z.boolean()
                    .or(z.null())
                    .or(z.undefined())
                    .optional(),
            ),
        );
        this.mount(
            'attributeNullMatchAll',
            { optional: true },
            createValidator(
                z.boolean()
                    .or(z.null())
                    .or(z.undefined())
                    .optional(),
            ),
        );

        this.mount(
            'scope',
            { optional: true },
            createValidator(
                z.enum(RealmScope)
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
                    .or(z.null())
                    .or(z.undefined())
                    .optional(),
            ),
        );
    }
}
