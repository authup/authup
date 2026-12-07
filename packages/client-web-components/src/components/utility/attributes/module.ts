/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AttributeValue } from '@authup/core-kit';
import {
    ATTRIBUTE_CUSTOM_KEYS_MAX,
    ATTRIBUTE_VALUE_LENGTH_MAX,
    AttributeValueType,
    encodeAttributeValue,
    isAttributeKeyValid,
} from '@authup/core-kit';
import type {
    AttributeEditorIssue,
    AttributeEditorRow,
    AttributeEditorRowIssues,
    AttributeEditorType,
    AttributesEditorState,
} from './types.ts';

type RowValue = { value: AttributeValue, issue?: undefined } | { value?: undefined, issue: AttributeEditorIssue };

export function buildAttributeEditorRow(
    id: number,
    key: string,
    value: AttributeValue,
) : AttributeEditorRow {
    let type : AttributeEditorType;
    let text = '';

    if (typeof value === 'string') {
        type = AttributeValueType.STRING;
        text = value;
    } else if (typeof value === 'number') {
        type = AttributeValueType.NUMBER;
        text = `${value}`;
    } else if (typeof value === 'boolean') {
        type = AttributeValueType.BOOLEAN;
    } else {
        type = AttributeValueType.JSON;
        text = JSON.stringify(value);
    }

    return {
        id,
        key,
        type,
        text,
        flag: value === true,
    };
}

/** A row with no key and no input yet, which the patch ignores. */
export function isAttributeEditorRowBlank(row: AttributeEditorRow) : boolean {
    return row.key.trim().length === 0 &&
        row.text.length === 0 &&
        !row.flag;
}

function hasNonFiniteNumber(value: unknown) : boolean {
    if (typeof value === 'number') {
        return !Number.isFinite(value);
    }

    if (value !== null && typeof value === 'object') {
        return Object.values(value).some((item) => hasNonFiniteNumber(item));
    }

    return false;
}

export function readAttributeEditorRowValue(row: AttributeEditorRow) : RowValue {
    let value : AttributeValue;

    switch (row.type) {
        case AttributeValueType.BOOLEAN:
            value = row.flag;

            break;
        case AttributeValueType.NUMBER: {
            const number = Number(row.text);

            if (row.text.trim().length === 0 || !Number.isFinite(number)) {
                return { issue: 'numberInvalid' };
            }

            value = number;

            break;
        }
        case AttributeValueType.JSON:
            try {
                value = JSON.parse(row.text) as AttributeValue;
            } catch {
                return { issue: 'jsonInvalid' };
            }

            // null is how a write deletes a key; a number JSON can not hold
            // (1e400 parses as Infinity) would be sent as null
            if (value === null || hasNonFiniteNumber(value)) {
                return { issue: 'jsonInvalid' };
            }

            break;
        default:
            value = row.text;
    }

    if (encodeAttributeValue(value).value.length > ATTRIBUTE_VALUE_LENGTH_MAX) {
        return { issue: 'tooLong' };
    }

    return { value };
}

function isSameValue(a: AttributeValue, b: AttributeValue) : boolean {
    const left = encodeAttributeValue(a);
    const right = encodeAttributeValue(b);

    return left.valueType === right.valueType && left.value === right.value;
}

/**
 * Validate the rows against the custom key rule and the server's limits,
 * and derive the patch against the stored attributes.
 */
export function evaluateAttributeEditorRows(
    stored: Record<string, AttributeValue>,
    rows: AttributeEditorRow[],
) : AttributesEditorState {
    const filled = rows.filter((row) => !isAttributeEditorRowBlank(row));

    const counts = new Map<string, number>();

    for (const row of filled) {
        const key = row.key.trim();

        counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    const issues : Record<number, AttributeEditorRowIssues> = {};
    const patch : Record<string, AttributeValue> = {};

    for (const row of filled) {
        const key = row.key.trim();
        const rowIssues : AttributeEditorRowIssues = {};

        if (!isAttributeKeyValid(key)) {
            rowIssues.key = 'keyInvalid';
        } else if ((counts.get(key) ?? 0) > 1) {
            rowIssues.key = 'keyDuplicate';
        }

        const output = readAttributeEditorRowValue(row);

        if (output.issue) {
            rowIssues.value = output.issue;
        }

        if (rowIssues.key || rowIssues.value) {
            issues[row.id] = rowIssues;

            continue;
        }

        const current = stored[key];
        const hasCurrent = Object.prototype.hasOwnProperty.call(stored, key) &&
            current !== null &&
            typeof current !== 'undefined';

        if (
            typeof output.value !== 'undefined' &&
            (!hasCurrent || !isSameValue(current, output.value))
        ) {
            patch[key] = output.value;
        }
    }

    for (const [key, value] of Object.entries(stored)) {
        if (value !== null && !counts.has(key)) {
            patch[key] = null;
        }
    }

    const tooMany = filled.length > ATTRIBUTE_CUSTOM_KEYS_MAX;

    return {
        patch,
        issues,
        tooMany,
        valid: !tooMany && Object.keys(issues).length === 0,
    };
}
