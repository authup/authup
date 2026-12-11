/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { NotSetError } from 'envix';
import { isSchemaEntryInput } from '../entry/check.ts';
import { assertSchemaValue, isSchemaInput } from '../schema/check.ts';
import { createSchemaPathGetter } from '../source/getter.ts';
import type {
    SchemaEntryInput,
    SchemaInput,
    SchemaRequiredOptions,
    SchemaRequiredSource,
} from '../types.ts';

type Missing = {
    entry: SchemaEntryInput<any, any>,
    path: string,
};

function readSection(value: unknown, key: string) : Record<string, unknown> | undefined {
    if (typeof value !== 'object' || value === null) {
        return undefined;
    }

    const section = (value as Record<string, unknown>)[key];

    return typeof section === 'object' && section !== null ?
        section as Record<string, unknown> :
        undefined;
}

function collectMissing<T>(
    schema: SchemaInput<T>,
    source: SchemaRequiredSource<any>,
    get: (path: string) => unknown,
    missing: Missing[],
) : void {
    const keys = Object.keys(schema) as (keyof T)[];

    for (const key of keys) {
        const entry = schema[key];
        const name = key as string;

        if (isSchemaInput(entry)) {
            collectMissing<any>(entry, {
                env: readSection(source.env, name),
                file: readSection(source.file, name),
            }, get, missing);

            continue;
        }

        if (!isSchemaEntryInput(entry)) {
            assertSchemaValue(name);
        }

        if (!entry.required) {
            continue;
        }

        if (entry.required !== true && !entry.required.when({ get })) {
            continue;
        }

        const supplied = [source.env, source.file].some(
            (data) => typeof (data as Record<string, unknown> | undefined)?.[name] !== 'undefined',
        );

        if (!supplied) {
            missing.push({ entry, path: entry.path || name });
        }
    }
}

function describeMissing(item: Missing, source: SchemaRequiredSource<any>) : string {
    const labels : string[] = [];

    if (source.env && item.entry.env) {
        labels.push(item.entry.env);
    }

    if (source.file) {
        labels.push(`"${item.path}" in the configuration file`);
    }

    return labels.length > 0 ? labels.join(' or ') : `"${item.path}"`;
}

/**
 * Throw when an entry declared `required` (unconditionally, or by its `when`)
 * was not supplied explicitly by one of the given sources.
 *
 * Presence is read from the SOURCE data (the results of `readSchemaFromEnv`
 * and `readSchemaFromFileTree`), never from the merged document, so a value
 * the defaults produced, or one equal to its default, still counts as unset.
 * `data` is the merged document, the input `resolveSchemaData` takes: `when`
 * reads it through the same lazy path getter, so it may ask for a derived key.
 *
 * Every missing key is collected first and reported in ONE envix
 * `NotSetError`, its message naming the variable and/or the document path of
 * each, its `keys` the variables.
 */
export function assertSchemaRequired<T>(
    schema: SchemaInput<T>,
    data: Partial<T>,
    options: SchemaRequiredOptions<T>,
) : void {
    const { get } = createSchemaPathGetter(schema, data);

    const missing : Missing[] = [];

    collectMissing(schema, options.source, get, missing);

    if (missing.length === 0) {
        return;
    }

    throw new NotSetError({
        message: `Required configuration is not set: ${missing.map((item) => describeMissing(item, options.source)).join('; ')}.`,
        keys: missing
            .map((item) => item.entry.env)
            .filter((env) : env is string => typeof env === 'string'),
    });
}
