/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';

const LOGICAL_OPERATORS = new Set(['$and', '$or', '$nor']);

/**
 * The field keys an attributes policy query reads, logical operators
 * walked. A key under `$elemMatch` names a field of an array element,
 * not of the record, so it is not listed.
 */
export function collectAttributesPolicyQueryKeys(query: unknown) : string[] {
    const output = new Set<string>();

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
                output.add(key);
            }
        }
    };

    visit(query);

    return [...output];
}
