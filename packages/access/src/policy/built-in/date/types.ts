/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyValue } from '../../types.ts';

export interface DatePolicyValue extends PolicyValue {
    start?: string | Date | number,

    end?: string | Date | number,
}
