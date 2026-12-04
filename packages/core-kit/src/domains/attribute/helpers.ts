/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ATTRIBUTE_KEY_LENGTH_MAX } from './constants.ts';

// the key grammar of a rapiq key-value relation (rapiq 2.6.0): a key every
// query parameter can address, `filter[attributes.<key>]` included
const SEGMENT_REGEX = /^[A-Za-z0-9_](?:[A-Za-z0-9_:-]*[A-Za-z0-9_])?$/;

const RESERVED_SEGMENTS : ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * A custom attribute key: dot-separated segments of letters, digits and
 * `_`, with `-` and `:` allowed inside a segment (`app.theme`, `oidc:sub`,
 * `x-request-id`).
 */
export function isAttributeKeyValid(input: string) : boolean {
    if (input.length === 0 || input.length > ATTRIBUTE_KEY_LENGTH_MAX) {
        return false;
    }

    return input.split('.').every(
        (segment) => SEGMENT_REGEX.test(segment) && !RESERVED_SEGMENTS.has(segment),
    );
}
