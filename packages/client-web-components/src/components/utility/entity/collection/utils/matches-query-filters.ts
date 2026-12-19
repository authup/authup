/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { hasOwnProperty } from '@authup/kit';
import { compileFilters } from '@rapiq/adapter-memory';
import type { IFilters } from '@rapiq/core';
import { collectConditionFields } from '@rapiq/core';

/** Undefined means the server must decide membership. */
export function matchesQueryFilters(record: object, filters: IFilters) : boolean | undefined {
    try {
        const fields = collectConditionFields(filters);
        const missing = fields.some((field) => !hasOwnProperty(record, field) || record[field] === undefined);

        if (missing || !fields.length) {
            return undefined;
        }

        // Database collations differ. Only trust a local decision when both
        // comparisons agree, including for negative conditions.
        const matches = compileFilters(filters)(record);
        const exact = compileFilters(filters, { caseSensitive: true })(record);

        return matches === exact ? matches : undefined;
    } catch {
        return undefined;
    }
}
