/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { definePolicyType } from '@authup/access';
import { Container } from 'validup';

export default [
    definePolicyType({
        type: 'remote',
        validator: new Container(),
        evaluator: { evaluate: async () => ({ success: true }) },
    }),
];
