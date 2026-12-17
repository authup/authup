/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IFilter } from '@rapiq/core';
import {
    ErrorCode,
    Filter,
    FilterFieldOperator,
    FiltersParseError,
} from '@rapiq/core';

const RANGE_OPERATORS: string[] = [
    FilterFieldOperator.LESS_THAN,
    FilterFieldOperator.LESS_THAN_EQUAL,
    FilterFieldOperator.GREATER_THAN,
    FilterFieldOperator.GREATER_THAN_EQUAL,
];

/**
 * The timestamp columns every entity carries (`@CreateDateColumn` /
 * `@UpdateDateColumn`). Matched on the leaf's LAST path segment, so a
 * dotted key reaching one through a relation (`user.createdAt`) is held
 * to the same rule as the root column.
 */
export const TIMESTAMP_FILTER_KEYS = ['createdAt', 'updatedAt'];

/**
 * Key-value maps whose keys are operator-defined (`attributes.createdAt`
 * is a custom attribute, no timestamp column).
 */
const MAP_PREFIXES = ['attributes'];

/**
 * Filters validate hook that admits a timestamp column under the range
 * operators only (`lt`, `lte`, `gt`, `gte`) and refuses every other
 * operator with a 400.
 *
 * Equality cannot be offered honestly: the stored precision differs by
 * dialect (postgres `timestamp` and mysql `datetime(6)` keep
 * microseconds, sqlite keeps seconds) while the API answers milliseconds,
 * so `eq` against a value the API returned matches nothing, and `in` /
 * `ne` / `nin` inherit the same defect. A filter that silently matches
 * nothing is worse than one that is refused. The refusal THROWS rather
 * than returning `undefined`: under rapiq's default dropping policy a
 * rejected leaf is removed, which would widen the result to every row.
 *
 * A key below a key-value map (`attributes.createdAt`) and every other
 * leaf pass through untouched.
 */
export function createTimestampFiltersGate(
    keys: string[] = TIMESTAMP_FILTER_KEYS,
): (input: IFilter) => IFilter {
    return (input) => {
        const segments = input.field.split('.');
        const name = segments[segments.length - 1];
        const isMapKey = segments.slice(0, -1).some((segment) => MAP_PREFIXES.includes(segment));

        if (isMapKey || !keys.includes(name) || RANGE_OPERATORS.includes(input.operator)) {
            return input;
        }

        throw new FiltersParseError({
            message: `The key ${input.field} accepts only the range operators ${RANGE_OPERATORS.join(', ')}.`,
            code: ErrorCode.OPERATOR_UNSUPPORTED,
        });
    };
}

/**
 * The text of an attribute operand as the value it spells: a number or a
 * boolean only when that is the canonical text the attribute store keeps for
 * it, so no digit and no notation is lost (`007`, `1e3` and a 19-digit id
 * stay text). A number or boolean operand matches the text rows of the same
 * spelling too, text matches text rows only.
 */
function readAttributeOperand(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map((element) => readAttributeOperand(element));
    }

    if (typeof value !== 'string') {
        return value;
    }

    if (value === 'true' || value === 'false') {
        return value === 'true';
    }

    const number = Number(value);

    return Number.isFinite(number) && `${number}` === value ? number : value;
}

/**
 * The filters validate hook of a schema whose `keys` an attribute store
 * serves (a name, or a map as `attributes.*`). Those keys declare no type,
 * so the decode hands their operand over as text (#4104). It is read here,
 * at the client's leaf, and not in the store: a compiled policy condition
 * reaches the store as well, and its text operand must not match a number
 * row the in-memory evaluation denies. Every other leaf is held to the
 * timestamp rule.
 */
export function createAttributeFiltersGate(keys: readonly string[]): (input: IFilter) => IFilter {
    const timestampGate = createTimestampFiltersGate();
    const names = new Set(keys.filter((key) => !key.endsWith('.*')));
    const prefixes = keys
        .filter((key) => key.endsWith('.*'))
        .map((key) => key.slice(0, -1));

    return (input) => {
        const isMapKey = prefixes.some((prefix) => input.field.startsWith(prefix));

        if (isMapKey || names.has(input.field)) {
            return new Filter(input.operator, input.field, readAttributeOperand(input.value));
        }

        return timestampGate(input);
    };
}
