/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { BasePolicy } from '../../types.ts';

export interface AttributeNamesPolicy extends BasePolicy<string, Record<never, never>> {
    names: string[],
    /**
     * The resource the names belong to, e.g. an entity type. When the
     * server knows it, every name must be one of its fields.
     */
    resource?: string | null
}
