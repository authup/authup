/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flattenObject } from '@authup/kit';

/**
 * The names a self write is judged by: each top-level key, so a denylist
 * entry `attributes` refuses any custom attribute (#4038), and each dotted
 * path the attribute-names evaluator derives from a record, so an entry like
 * `attributes.tier` still governs one of them.
 */
export function buildSelfWriteAttributeNames(data: Record<string, any>): string[] {
    return [...new Set([
        ...Object.keys(data),
        ...Object.keys(flattenObject(data)),
    ])];
}
