/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AttributeValueType } from './constants.ts';

/**
 * A JSON value. Arrays and objects are typed as one string-keyed record on
 * purpose: the query schemas' key inference reads that as a leaf, while a
 * recursive JSON type or an array member makes `value` a relation.
 */
export type AttributeValue = string |
number |
boolean |
null |
Record<string, any>;

/**
 * An attribute value in its stored form: the canonical text of its type.
 */
export type AttributeStoredValue = {
    valueType: `${AttributeValueType}`,
    value: string,
};
