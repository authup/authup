/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isSchemaEntryInput } from '../entry/index.ts';
import { assertSchemaValue, isSchemaInput } from '../schema/check.ts';
import type { SchemaEntryInput, SchemaInput, SchemaPathGetter } from '../types.ts';

type Slot = {
    entry: SchemaEntryInput<any, any>,
    container: Record<string, unknown>,
    key: string,
};

/**
 * Every entry of a registry, indexed by the absolute document path it reads
 * from, paired with the place in the VALUE its result belongs.
 *
 * A registry is shaped like the config while the document is addressed by
 * path, so the index is what lets one key reach another regardless of how the
 * reading service selected it: server-core spreads a section flat, a console
 * nests it, and `core.port` means the same location to both.
 */
function indexByPath<T>(
    schema: SchemaInput<T>,
    data: Record<string, unknown>,
    slots: Map<string, Slot>,
) : void {
    const keys = Object.keys(schema) as (keyof T)[];

    for (const key of keys) {
        const entry = schema[key];
        const name = key as string;

        if (isSchemaEntryInput(entry)) {
            slots.set(entry.path || name, {
                entry,
                container: data,
                key: name,
            });

            continue;
        }

        if (isSchemaInput(entry)) {
            // copied, so resolving never writes into the caller's section objects
            const nested = { ...(data[name] as Record<string, unknown> | undefined) };

            data[name] = nested;

            indexByPath<any>(entry, nested, slots);

            continue;
        }

        assertSchemaValue(name);
    }
}

/**
 * The lazy, memoized path getter of the resolve pass, over a copy of `data`:
 * `get(path)` runs the entry's `resolve` (and, through it, every key that one
 * reads) on first access, writes the result into `output` and throws on a
 * cycle or an unknown path.
 */
export function createSchemaPathGetter<T>(
    schema: SchemaInput<T>,
    data: Partial<T>,
) : SchemaPathGetter {
    const output = { ...data } as Record<string, unknown>;

    const slots = new Map<string, Slot>();

    indexByPath(schema, output, slots);

    const resolved = new Set<string>();
    const visiting : string[] = [];

    const get = (path: string) : unknown => {
        const slot = slots.get(path);

        if (!slot) {
            throw new Error(
                `The config key "${path}" is not part of this registry, so a resolver cannot read it. ` +
                'Select the section that declares it, or reference a key this service reads.',
            );
        }

        if (resolved.has(path)) {
            return slot.container[slot.key];
        }

        if (visiting.includes(path)) {
            throw new Error(
                `The config keys ${[...visiting, path].map((p) => `"${p}"`).join(' -> ')} resolve in a cycle.`,
            );
        }

        visiting.push(path);

        try {
            if (slot.entry.resolve) {
                slot.container[slot.key] = slot.entry.resolve({
                    value: slot.container[slot.key],
                    get,
                });
            }

            resolved.add(path);
        } finally {
            visiting.pop();
        }

        return slot.container[slot.key];
    };

    return {
        output,
        paths: slots.keys().toArray(),
        get,
    };
}
