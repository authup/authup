/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';

function collectPaths(input: Record<string, any>, prefix: string, output: Set<string>): void {
    for (const [key, value] of Object.entries(input)) {
        const path = prefix ? `${prefix}.${key}` : key;

        output.add(path);

        if (isObject(value)) {
            collectPaths(value, path, output);
        }
    }
}

/**
 * The names a self write is judged by: every path of the record and every
 * prefix of it, an empty object's or array's own path included. A denylist
 * entry `attributes` refuses any custom attribute (#4038), and an entry like
 * `attributes.tier` refuses that attribute whatever value it holds: a
 * scalar, an object, an empty one.
 */
export function buildSelfWriteAttributeNames(data: Record<string, any>): string[] {
    const output = new Set<string>();

    collectPaths(data, '', output);

    return [...output];
}
