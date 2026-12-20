/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyConfig } from '../../policy/index.ts';

const UNSTORABLE = Symbol('unstorable');

function toStorableValue(
    value: unknown,
    key?: string,
    ancestors: Set<object> = new Set<object>(),
) : unknown {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') {
        return value;
    }

    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : UNSTORABLE;
    }

    if (value instanceof RegExp) {
        return key === '$regex' ? String(value) : UNSTORABLE;
    }

    if (typeof value !== 'object' || ancestors.has(value)) {
        return UNSTORABLE;
    }

    if (!Array.isArray(value)) {
        const prototype = Object.getPrototypeOf(value);

        if (prototype !== null && prototype !== Object.prototype) {
            return UNSTORABLE;
        }
    }

    ancestors.add(value);

    try {
        if (Array.isArray(value)) {
            const output : unknown[] = [];

            for (const item of value) {
                const next = typeof item === 'undefined' ?
                    UNSTORABLE :
                    toStorableValue(item, undefined, ancestors);

                if (next === UNSTORABLE) {
                    return UNSTORABLE;
                }

                output.push(next);
            }

            return output;
        }

        const output : Record<string, unknown> = {};

        for (const [name, item] of Object.entries(value)) {
            if (typeof item === 'undefined') {
                continue;
            }

            const next = toStorableValue(item, name, ancestors);

            if (next === UNSTORABLE) {
                return UNSTORABLE;
            }

            output[name] = next;
        }

        return output;
    } finally {
        ancestors.delete(value);
    }
}

export function toSerializablePolicy(input: PolicyConfig) : PolicyConfig | null {
    const output : Record<string, unknown> = {};

    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
        if (typeof value === 'undefined') {
            continue;
        }

        if (value instanceof Date) {
            output[key] = value.getTime();

            continue;
        }

        if (key === 'children' && Array.isArray(value)) {
            const children : PolicyConfig[] = [];

            for (const child of value as PolicyConfig[]) {
                const next = toSerializablePolicy(child);

                if (!next) {
                    return null;
                }

                children.push(next);
            }

            output[key] = children;

            continue;
        }

        const next = toStorableValue(value, key);

        if (next === UNSTORABLE) {
            return null;
        }

        output[key] = next;
    }

    return output;
}
