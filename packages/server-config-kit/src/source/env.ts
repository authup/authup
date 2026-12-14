/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    type Envix,
    InvalidValueError,
    envix,
    toArray,
    toBool,
    toInt,
} from 'envix';
import type { SchemaEnvReader, SchemaInput } from '../types.ts';
import { isSchemaEntryInput } from '../entry/check.ts';
import { readSchemaEntryFromEnv } from '../entry/env.ts';
import { assertSchemaValue, isSchemaInput } from '../schema/check.ts';

const BOOLEAN_TRUE_VALUES = new Set(['true', 't', '1', 'yes', 'y', 'on']);
const BOOLEAN_FALSE_VALUES = new Set(['false', 'f', '0', 'no', 'n', 'off']);

/**
 * An empty string is skipped, the key keeps its default.
 */
export const readEnvString : SchemaEnvReader = (raw) => (raw || undefined);

/**
 * Lenient boolean: only true/t/1 and false/f/0 (any case) are recognized,
 * anything else is silently skipped.
 */
export const readEnvBool : SchemaEnvReader = (raw) => toBool(raw);

/**
 * Boolean env reader that FAILS LOUD on a set-but-unrecognized value instead
 * of silently falling back to the default (envix's `readBool` swallows e.g.
 * `MFA_REQUIRED=yes`). Reserved for security-relevant toggles where a silent
 * default is a weakened posture. The error is envix's `InvalidValueError`
 * naming the variable in `keys`; the value stays out of it, since a
 * mis-pasted secret must not reach the boot log. Returns `undefined` when the
 * var is blank.
 */
export const readEnvBoolStrict : SchemaEnvReader = (raw, name) => {
    if (raw.trim().length === 0) {
        return undefined;
    }

    const normalized = raw.trim().toLowerCase();

    if (BOOLEAN_TRUE_VALUES.has(normalized)) {
        return true;
    }

    if (BOOLEAN_FALSE_VALUES.has(normalized)) {
        return false;
    }

    throw new InvalidValueError({
        message: `The environment variable ${name} must be a boolean value.`,
        keys: [name],
    });
};

/**
 * A plain decimal integer. A set value that is not one (`1h`, `3000x`,
 * `0x10`, `1e3`) FAILS LOUD naming the variable rather than being cut to its
 * numeric prefix: `TOKEN_ACCESS_MAX_AGE=1h` must not mean one second. The
 * value stays out of the message. Returns `undefined` when the var is blank.
 */
export const readEnvInt : SchemaEnvReader = (raw, name) => {
    if (raw.trim().length === 0) {
        return undefined;
    }

    const value = toInt(raw, { strict: true });

    if (typeof value === 'undefined') {
        throw new Error(`The environment variable ${name} must be an integer.`);
    }

    return value;
};

/**
 * A comma-separated list of trimmed entries; an empty list is skipped.
 */
export const readEnvArray : SchemaEnvReader = (raw) => toArray(raw, { min: 1 });

/**
 * A boolean word switches the service on or off, anything else is a
 * connection string. An empty string is skipped, the key keeps its default.
 */
export const readEnvBoolOrString : SchemaEnvReader = (raw) => toBool(raw) ?? (raw || undefined);

/**
 * The raw (untrimmed) string, skipped when blank. Canonicalized again in
 * normalizeConfig for every config surface; the env read keeps the raw
 * string, the shared canonicalizer decides.
 */
export const readEnvRaw : SchemaEnvReader = (raw) => (raw.trim().length > 0 ? raw : undefined);

/**
 * A JSON document, for a key whose value is a structure. A set value that
 * does not parse FAILS LOUD naming the variable; the value stays out of the
 * message, since it may carry a secret. The schema type validates the
 * parsed value. Returns `undefined` when the var is blank.
 */
export const readEnvJSON : SchemaEnvReader = (raw, name) => {
    if (raw.trim().length === 0) {
        return undefined;
    }

    try {
        return JSON.parse(raw);
    } catch {
        throw new InvalidValueError({
            message: `The environment variable ${name} must be a JSON document.`,
            keys: [name],
        });
    }
};

/**
 * The values every schema key carrying an environment variable name reads
 * from the environment. A key without one, an unset variable, and a reader
 * answering undefined are all skipped, so the caller's own defaults stand.
 *
 * Variables are read from `source`, the process environment unless given.
 */
export function readSchemaFromEnv<T>(schema: SchemaInput<T>, source: Envix = envix) : Partial<T> {
    const options : Record<string, unknown> = {};

    const keys = Object.keys(schema) as (keyof T)[];

    for (const key of keys) {
        const entry = schema[key];

        if (isSchemaEntryInput(entry)) {
            const value = readSchemaEntryFromEnv(entry, source);

            if (typeof value !== 'undefined') {
                options[key as string] = value;
            }

            continue;
        }

        if (isSchemaInput(entry)) {
            options[key as string] = readSchemaFromEnv<any>(entry, source);

            continue;
        }

        assertSchemaValue(key as string);
    }

    return options as Partial<T>;
}
