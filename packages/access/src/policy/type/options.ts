/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Container } from 'validup';
import { isObject } from '@authup/kit';
import type { JSONSchema } from './types.ts';

export const POLICY_INVERT_KEY = 'invert';

export function readPolicyOptionsProperties(schema: JSONSchema) : Record<string, unknown> {
    return isObject(schema.properties) ? schema.properties : {};
}

/**
 * The options schema of a validator, `invert` excluded. A part the
 * validator cannot describe is `{}` (any value).
 */
export function buildPolicyOptionsSchema(validator: Container<Record<string, any>>) : JSONSchema {
    // every mount, a write-only one included, is an option a form fills
    const output = { ...validator.describe({ group: '*' }) };

    delete output.$schema;

    const properties = readPolicyOptionsProperties(output);

    if (!Object.hasOwn(properties, POLICY_INVERT_KEY)) {
        return output;
    }

    output.properties = Object.fromEntries(Object.entries(properties).filter(([key]) => key !== POLICY_INVERT_KEY));

    const required = Array.isArray(output.required) ?
        output.required.filter((key) => key !== POLICY_INVERT_KEY) :
        [];

    if (required.length > 0) {
        output.required = required;
    } else {
        delete output.required;
    }

    return output;
}
