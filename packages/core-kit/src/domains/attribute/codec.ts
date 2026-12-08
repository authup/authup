/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { deserialize } from '@authup/kit';
import { AttributeValueType } from './constants.ts';
import type { AttributeStoredValue, AttributeValue } from './types.ts';

const UNPAIRED_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

function replace(_key: string, value: unknown) : unknown {
    if (typeof value === 'bigint' || value instanceof RegExp) {
        return value.toString();
    }

    return value;
}

/**
 * Encode a value into its stored form. A string is stored as is, a finite
 * number and a boolean as their literal, everything else (null, an array,
 * an object) as JSON. `undefined` is stored as null; a bigint, a RegExp and
 * a number JSON cannot represent (NaN, Infinity) as their string form; a
 * string holding U+0000 or an unpaired surrogate as JSON.
 */
export function encodeAttributeValue(input: unknown): AttributeStoredValue {
    if (typeof input === 'string') {
        // postgres text holds no U+0000, and UTF-8 no unpaired surrogate
        // (the driver would store U+FFFD): such a string is stored escaped
        if (input.includes('\0') || UNPAIRED_SURROGATE.test(input)) {
            return { valueType: AttributeValueType.JSON, value: JSON.stringify(input) };
        }

        return { valueType: AttributeValueType.STRING, value: input };
    }

    if (typeof input === 'bigint' || input instanceof RegExp) {
        return { valueType: AttributeValueType.STRING, value: input.toString() };
    }

    if (typeof input === 'number') {
        if (!Number.isFinite(input)) {
            return { valueType: AttributeValueType.STRING, value: `${input}` };
        }

        return { valueType: AttributeValueType.NUMBER, value: `${input}` };
    }

    if (typeof input === 'boolean') {
        return { valueType: AttributeValueType.BOOLEAN, value: input ? 'true' : 'false' };
    }

    return {
        valueType: AttributeValueType.JSON,
        value: JSON.stringify(input ?? null, replace),
    };
}

/**
 * Drop the keys a later merge could turn into prototype pollution, as the
 * legacy reading (destr) did.
 */
function revive(key: string, value: unknown) : unknown {
    if (
        key === '__proto__' ||
        (key === 'constructor' && !!value && typeof value === 'object' && 'prototype' in value)
    ) {
        return undefined;
    }

    return value;
}

/**
 * Decode a stored value by its type. An unknown type or unreadable JSON
 * reads as the stored text, and a value that is no text (already decoded)
 * is returned as it is.
 */
export function decodeAttributeValue(
    valueType: string | null | undefined,
    value: unknown,
): AttributeValue {
    if (value === null || typeof value === 'undefined') {
        return null;
    }

    if (typeof value !== 'string') {
        return value as AttributeValue;
    }

    switch (valueType) {
        case AttributeValueType.NUMBER:
            return Number(value);
        case AttributeValueType.BOOLEAN:
            return value === 'true';
        case AttributeValueType.LEGACY:
            return deserialize(value) ?? null;
        case AttributeValueType.JSON:
            try {
                return JSON.parse(value, revive) as AttributeValue;
            } catch {
                return value;
            }
        default:
            return value;
    }
}

/**
 * Decode the `value` of a stored attribute row in place. A row read
 * without its `value` (a projection) is left as it is.
 */
export function decodeAttributeRow<T extends { valueType?: string | null, value?: unknown }>(row: T): T {
    if (typeof row.value !== 'undefined') {
        row.value = decodeAttributeValue(row.valueType, row.value);
    }

    return row;
}
