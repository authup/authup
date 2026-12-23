/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ICondition } from '@rapiq/core';
import { and, eq, inArray } from '@rapiq/core';

/**
 * The condition of a repository read by the columns of an entity a generic
 * caller does not know: every column equals its value, `null` matches null
 * and an array matches any of its values. A key that holds `undefined` is
 * refused, never dropped: without it the read would match more rows.
 */
export function buildColumnConditions(where: Record<string, string | string[] | null | undefined>) : ICondition {
    return and(...Object.entries(where).map(([key, value]) => {
        if (typeof value === 'undefined') {
            throw new TypeError(`The column ${key} has no value to match.`);
        }

        return Array.isArray(value) ? inArray(key, value) : eq(key, value);
    }));
}
