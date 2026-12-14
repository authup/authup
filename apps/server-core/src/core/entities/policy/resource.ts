/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType, collectAttributesPolicyQueryKeys } from '@authup/access';
import { ValidationError } from '@authup/errors';
import type { Issue } from '@ebec/core';
import { flattenIssueItems, isBaseError } from '@ebec/core';
import type { FieldType, Schema } from '@rapiq/core';
import { ErrorCode } from '@rapiq/core';
import { MongoFiltersParser } from '@rapiq/parser-mongo';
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

function describeType(type: FieldType) : string {
    if (typeof type === 'string') {
        return type;
    }

    return 'format' in type && type.format ? type.format : type.type;
}

/**
 * Refuse a value a typed field of the resource does not hold, and one
 * written in another form than the field holds it: the evaluation
 * compares the stored value as written, so `'true'` never equals `true`.
 * Only the field types of the schema are read, none of its request
 * rules. A custom attribute has no type, and a query the parser refuses
 * for another reason is left to the evaluation.
 */
function assertPolicyQueryValues(resource: string, schema: Schema, query: unknown) : void {
    const { types } = schema;

    if (!types) {
        return;
    }

    let issues : Issue[];

    try {
        new MongoFiltersParser().parse(query, {
            types,
            typesStrict: true,
            throwOnFailure: true,
        });

        return;
    } catch (e) {
        if (!isBaseError(e)) {
            return;
        }

        issues = flattenIssueItems(e.issues ?? []);
    }

    const values : string[] = [];
    const operators : string[] = [];

    for (const issue of issues) {
        const key = issue.path.join('.');

        if (!Object.hasOwn(types, key)) {
            continue;
        }

        if (issue.code === ErrorCode.FILTER_VALUE_TYPE_INVALID) {
            values.push(`${key} (${describeType(types[key])})`);
        } else if (issue.code === ErrorCode.FILTER_OPERATOR_TYPE_INVALID) {
            operators.push(`${key} (${describeType(types[key])})`);
        }
    }

    const messages : string[] = [];

    if (values.length > 0) {
        messages.push(`The query compares fields of the resource \`${resource}\` with a value their type does not hold as written: ${values.join(', ')}.`);
    }

    if (operators.length > 0) {
        messages.push(`The query applies an operator the field type of the resource \`${resource}\` does not support: ${operators.join(', ')}.`);
    }

    if (messages.length > 0) {
        throw new ValidationError(messages.join(' '));
    }
}

/**
 * Refuse an attributes policy whose query reads a key its resource does
 * not have, or an attribute names policy naming such a key: either denies
 * every record, silently. An attributes policy query is also checked
 * against the field types of its resource. A resource without a schema
 * the server knows is not checked, nor is a policy of another type.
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

    if (unknown.length > 0) {
        throw new ValidationError(type === BuiltInPolicyType.ATTRIBUTES ?
            `The query reads keys the resource \`${options.resource}\` does not have: ${unknown.join(', ')}.` :
            `Some names are not fields of the resource \`${options.resource}\`: ${unknown.join(', ')}.`);
    }

    if (type === BuiltInPolicyType.ATTRIBUTES) {
        assertPolicyQueryValues(options.resource, schema, options.query);
    }
}
