/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ValidationError } from '@authup/errors';
import { isObject } from '@authup/kit';
import { ATTRIBUTE_CUSTOM_KEYS_MAX_DEFAULT, ATTRIBUTE_VALUE_LENGTH_MAX } from 'repoly';

/**
 * The most dotted segments one path may have: nested keys carry no key
 * validation, so a key of dots alone would otherwise name thousands of
 * prefixes.
 */
const NAME_SEGMENTS_MAX = 32;

/**
 * The most characters all names of one write may hold together: as many
 * attributes as an entity holds, each the longest value it may store.
 */
const NAMES_LENGTH_MAX = ATTRIBUTE_CUSTOM_KEYS_MAX_DEFAULT * ATTRIBUTE_VALUE_LENGTH_MAX;

type NameBudget = { length: number };

function refuse(): never {
    throw new ValidationError('The attribute names of the write are too deep or too long.');
}

function addPrefixes(path: string, output: Set<string>, budget: NameBudget): void {
    // the segments and the length of every prefix, measured before any
    // prefix is built: each dot ends one, the path itself is the last
    let segments = 1;
    let { length } = path;
    let dot = path.indexOf('.');

    while (dot !== -1) {
        segments++;
        length += dot;

        if (segments > NAME_SEGMENTS_MAX) {
            refuse();
        }

        dot = path.indexOf('.', dot + 1);
    }

    budget.length += length;

    if (budget.length > NAMES_LENGTH_MAX) {
        refuse();
    }

    let end = path.indexOf('.');

    while (end !== -1) {
        output.add(path.slice(0, end));
        end = path.indexOf('.', end + 1);
    }

    output.add(path);
}

function collectPaths(input: Record<string, any>, prefix: string, output: Set<string>, budget: NameBudget): void {
    for (const [key, value] of Object.entries(input)) {
        const path = prefix ? `${prefix}.${key}` : key;

        // a key may carry dots itself (`app.theme`): it is judged like the
        // nested object the evaluator would flatten to the same path, so
        // every segment prefix is a name of its own
        addPrefixes(path, output, budget);

        if (isObject(value)) {
            collectPaths(value, path, output, budget);
        }
    }
}

/**
 * The names a self write is judged by: every path of the record and every
 * dotted prefix of it, an empty object's or array's own path and the
 * segments of a key holding dots included. A denylist entry `attributes`
 * refuses any custom attribute (#4038), and an entry like `attributes.tier`
 * refuses that attribute whatever value it holds (a scalar, an object, an
 * empty one), as `attributes.app` refuses the key `app.theme`. A write whose
 * names would pass the segment or length bound is refused before they are
 * built.
 */
export function buildSelfWriteAttributeNames(data: Record<string, any>): string[] {
    const output = new Set<string>();

    collectPaths(data, '', output, { length: 0 });

    return [...output];
}
