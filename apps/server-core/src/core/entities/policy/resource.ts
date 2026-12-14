/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType, collectAttributesPolicyQueryKeys } from '@authup/access';
import { ValidationError } from '@authup/errors';
import type {
    FieldType,
    ICondition,
    IFilter,
    Schema,
} from '@rapiq/core';
import { castFilterValue, isFilter, isFilters } from '@rapiq/core';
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

// Upstream: tada5hi/rapiq#1126 (the leaves are cast one by one until the parser checks field types alone and refuses a converting cast)
function collectFilters(condition: ICondition, output: IFilter[] = []) : IFilter[] {
    if (isFilter(condition)) {
        output.push(condition);
    } else if (isFilters(condition)) {
        for (const child of condition.value) {
            collectFilters(child, output);
        }
    }

    return output;
}

function describeType(type: FieldType) : string {
    if (typeof type === 'string') {
        return type;
    }

    return 'format' in type && type.format ? type.format : type.type;
}

function isSameForm(given: unknown, cast: unknown) : boolean {
    if (Array.isArray(given) && Array.isArray(cast)) {
        return given.every((element, index) => isSameForm(element, cast[index]));
    }

    // a date has no form of its own in a stored query
    return cast instanceof Date || given === cast;
}

function describeForm(given: unknown, cast: unknown) : string {
    if (Array.isArray(given) && Array.isArray(cast)) {
        const index = given.findIndex((element, i) => !isSameForm(element, cast[i]));

        return JSON.stringify(cast[index]);
    }

    return JSON.stringify(cast);
}

/**
 * Refuse a value a typed field of the resource does not hold, and one
 * written in another form than the field holds it: the evaluation
 * compares the stored value as written, so `'true'` never equals `true`.
 * Only the field types of the schema are read, none of its request
 * rules. A custom attribute has no type, and a query the parser refuses
 * is left to the evaluation.
 */
function assertPolicyQueryValues(resource: string, schema: Schema, query: unknown) : void {
    const { types } = schema;

    if (!types) {
        return;
    }

    let filters : IFilter[];

    try {
        filters = collectFilters(new MongoFiltersParser().parse(query));
    } catch {
        return;
    }

    const values : string[] = [];
    const operators : string[] = [];
    const forms : string[] = [];

    for (const filter of filters) {
        if (!Object.hasOwn(types, filter.field)) {
            continue;
        }

        const type = types[filter.field];
        const cast = castFilterValue(type, filter.operator, filter.value, { native: true });

        if (!cast.success) {
            if (cast.code === 'filterOperatorTypeInvalid') {
                operators.push(`${filter.field} (${filter.operator} on ${describeType(type)})`);
            } else {
                values.push(`${filter.field} (${describeType(type)})`);
            }

            continue;
        }

        if (!isSameForm(filter.value, cast.value)) {
            forms.push(`${filter.field} (${describeForm(filter.value, cast.value)})`);
        }
    }

    const messages : string[] = [];

    if (values.length > 0) {
        messages.push(`The query compares fields of the resource \`${resource}\` with a value their type does not hold: ${values.join(', ')}.`);
    }

    if (operators.length > 0) {
        messages.push(`The query applies an operator the field type of the resource \`${resource}\` does not support: ${operators.join(', ')}.`);
    }

    if (forms.length > 0) {
        messages.push(`The query must write the values of the resource \`${resource}\` as their field type holds them: ${forms.join(', ')}.`);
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
