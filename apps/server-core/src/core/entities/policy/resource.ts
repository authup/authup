/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType, collectAttributesPolicyQueryKeys } from '@authup/access';
import { ValidationError } from '@authup/errors';
import type { Schema } from '@rapiq/core';
import { schemaRegistry } from '../../query/index.ts';

// a required column is read whether listed or not
function isField(schema: Schema, key: string) : boolean {
    return schema.fields.covers(key) || schema.fields.required.includes(key);
}

function readKeys(type: string | undefined, options: Record<string, any>) : string[] | undefined {
    if (type === BuiltInPolicyType.ATTRIBUTES) {
        return collectAttributesPolicyQueryKeys(options.query);
    }

    if (type === BuiltInPolicyType.ATTRIBUTE_NAMES) {
        return Array.isArray(options.names) ?
            options.names.filter((name: unknown): name is string => typeof name === 'string') :
            [];
    }

    return undefined;
}

/**
 * Refuse an attributes policy whose query reads a key its resource does
 * not have, or an attribute names policy naming such a key: either denies
 * every record, silently. A resource without a schema the server knows is
 * not checked, nor is a policy of another type.
 */
export function assertPolicyResource(type: string | undefined, options: Record<string, any>) : void {
    if (typeof options.resource !== 'string') {
        return;
    }

    const keys = readKeys(type, options);

    if (!keys) {
        return;
    }

    const schema = schemaRegistry.get(options.resource);

    if (!schema) {
        return;
    }

    const unknown = keys.filter((key) => !isField(schema, key));

    if (unknown.length === 0) {
        return;
    }

    throw new ValidationError(type === BuiltInPolicyType.ATTRIBUTES ?
        `The query reads keys the resource \`${options.resource}\` does not have: ${unknown.join(', ')}.` :
        `Some names are not fields of the resource \`${options.resource}\`: ${unknown.join(', ')}.`);
}
