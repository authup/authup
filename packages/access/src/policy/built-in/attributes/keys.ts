/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';

const LOGICAL_OPERATORS = new Set(['$and', '$or', '$nor']);

function isNestedFieldObject(value: unknown) : value is Record<string, unknown> {
    if (!isObject(value)) {
        return false;
    }

    const keys = Object.keys(value);

    return keys.length > 0 && keys.every((key) => !key.startsWith('$'));
}

/**
 * The field keys an attributes policy query reads, logical operators
 * walked. A nested object without operators reads the dotted path below
 * it (`{ attributes: { team } }` reads `attributes.team`), as rapiq's
 * mongo parser expands it. A key under `$elemMatch` names a field of an
 * array element, not of the record, so it is not listed.
 */
export function collectAttributesPolicyQueryKeys(query: unknown) : string[] {
    const output = new Set<string>();

    const visitField = (path: string, value: unknown) => {
        if (!isNestedFieldObject(value)) {
            output.add(path);

            return;
        }

        for (const [key, child] of Object.entries(value)) {
            visitField(`${path}.${key}`, child);
        }
    };

    const visit = (node: unknown) => {
        if (!isObject(node)) {
            return;
        }

        for (const [key, value] of Object.entries(node)) {
            if (LOGICAL_OPERATORS.has(key)) {
                if (Array.isArray(value)) {
                    value.forEach(visit);
                }

                continue;
            }

            if (key === '$not') {
                visit(value);

                continue;
            }

            if (!key.startsWith('$')) {
                visitField(key, value);
            }
        }
    };

    visit(query);

    return [...output];
}
