/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createHash } from 'node:crypto';
import { encodeAttributeValue } from '@authup/core-kit';
import type { AttributeColumns } from './types.ts';

/**
 * The `value_hash` of an attribute row's canonical text: SHA-256 hex of
 * its lowercase form, so a filter matches case-insensitively. Computed in
 * node only (writes, filter operands and the boot conversion of legacy
 * rows, `convertLegacyAttributes`): the databases' `lower` disagrees
 * with JavaScript's on some non-ASCII text, and a row hashed one way is
 * not found by an operand hashed the other.
 */
export function hashAttributeValue(text: string | null) : string | null {
    if (text === null) {
        return null;
    }

    return createHash('sha256')
        .update(text.toLowerCase())
        .digest('hex');
}

/**
 * The value columns of an attribute row: its canonical text, its type and
 * the hash a filter compares. `hashed: false` (a secret) stores no hash,
 * since an unsalted hash of a weak plaintext allows offline guessing.
 */
export function encodeAttributeColumns(
    input: unknown,
    options: { hashed?: boolean } = {},
) : AttributeColumns {
    const stored = encodeAttributeValue(input);

    return {
        ...stored,
        valueHash: options.hashed === false ?
            null :
            hashAttributeValue(stored.value),
    };
}
