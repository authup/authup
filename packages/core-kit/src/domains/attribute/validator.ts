/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { z } from 'zod';
import { encodeAttributeValue } from './codec.ts';
import { ATTRIBUTE_CUSTOM_KEYS_MAX, ATTRIBUTE_VALUE_LENGTH_MAX } from './constants.ts';
import { isAttributeKeyValid } from './helpers.ts';

/**
 * One custom attribute value: any JSON value but `null`, whose stored text
 * stays within `ATTRIBUTE_VALUE_LENGTH_MAX`.
 */
export function createAttributeValueSchema() {
    return z.json()
        .refine((value) => value !== null, { message: 'A custom attribute value cannot be null.' })
        .refine(
            (value) => encodeAttributeValue(value).value.length <= ATTRIBUTE_VALUE_LENGTH_MAX,
            { message: `A custom attribute value is at most ${ATTRIBUTE_VALUE_LENGTH_MAX} characters long.` },
        );
}

/**
 * The custom attributes of an entity write: a key to set maps to its
 * value, a key to delete to `null`.
 */
export function createAttributesSchema() {
    return z.record(
        z.string().refine(isAttributeKeyValid, { message: 'The custom attribute key is invalid.' }),
        z.union([z.null(), createAttributeValueSchema()]),
    ).refine(
        // a deletion (`null`) adds no key; the store checks the stored total
        (value) => Object.values(value).filter((item) => item !== null).length <= ATTRIBUTE_CUSTOM_KEYS_MAX,
        { message: `At most ${ATTRIBUTE_CUSTOM_KEYS_MAX} custom attributes.` },
    );
}
