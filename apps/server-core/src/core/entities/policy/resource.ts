/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { collectAttributesPolicyQueryKeys } from '@authup/access';
import { ValidationError } from '@authup/errors';
import type { Schema } from '@rapiq/core';
import { schemaRegistry } from '../../query/index.ts';

// a required column is read whether listed or not
function isField(schema: Schema, key: string) : boolean {
    return schema.fields.covers(key) || schema.fields.required.includes(key);
}

/**
 * Refuse an attributes policy whose query reads a key its resource does
 * not have: such a query denies every record, silently. A resource
 * without a schema the server knows is not checked.
 */
export function assertAttributesPolicyResource(options: Record<string, any>) : void {
    if (typeof options.resource !== 'string') {
        return;
    }

    const schema = schemaRegistry.get(options.resource);

    if (!schema) {
        return;
    }

    const unknown = collectAttributesPolicyQueryKeys(options.query)
        .filter((key) => !isField(schema, key));

    if (unknown.length > 0) {
        throw new ValidationError(
            `The query reads keys the resource \`${options.resource}\` does not have: ${unknown.join(', ')}.`,
        );
    }
}
