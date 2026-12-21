/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { MongoFiltersParserInput } from '@rapiq/parser-mongo';
import type { BasePolicy } from '../../types.ts';

export type AttributesPolicyQuery<
    T extends Record<string, any> = Record<string, any>,
> = MongoFiltersParserInput<T>;

export interface AttributesPolicy<
    T extends Record<string, any> = Record<string, any>,
> extends BasePolicy<string, Record<never, never>> {
    query: AttributesPolicyQuery<T>,
    /**
     * The resource the query reads, e.g. an entity type. When the server
     * knows it, every key of the query must be one of its fields.
     */
    resource?: string | null
}
