/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { readQueryKeys } from '@authup/access';
import { isObject } from '@authup/kit';
import type { IQuery, Schema } from '@rapiq/core';
import { schemaRegistry } from './module.ts';
import { ReachCheckField } from './projection.ts';

function collectNames(row: Record<string, any>, schema: Schema<any> | undefined, prefix: string, output: string[]): void {
    for (const [key, value] of Object.entries(row)) {
        const name = `${prefix}${key}`;

        if (isObject(value) && schema?.hasRelationDeclaration(key)) {
            collectNames(value, schemaRegistry.get(schema.mapSchema(key)), `${name}.`, output);
        } else if (isObject(value) && schema?.fields.allowed.includes(`${key}.*`)) {
            output.push(...Object.keys(value).map((item) => `${name}.${item}`));
        } else {
            output.push(name);
        }
    }
}

/**
 * The attribute names a row of the schema answers, the same for a list and
 * for a record: a column by its name (a stored document too, never the keys
 * inside it), a map the schema allows by its keys (`attributes.salary`) and
 * a loaded relation by its own names (`realm.name`, or `realm` when absent).
 * With the `query` of the read, the {@link ReachCheckField} columns loaded
 * for the check alone are left out. A joined row names the relation `path`
 * it sits at.
 */
export function readRecordAttributeNames(
    row: Record<string, any>,
    schema: Schema<any> | undefined,
    query?: IQuery,
    path?: string,
): string[] {
    const prefix = path ? `${path}.` : '';
    const added = (query?.fields?.value ?? [])
        .filter((field) => field instanceof ReachCheckField && field.name.startsWith(prefix))
        .map((field) => field.name.substring(prefix.length));

    const names: string[] = [];

    collectNames(row, schema, '', names);

    return names.filter((name) => added.every((item) => name !== item && !name.startsWith(`${item}.`)));
}

/**
 * The attribute names a list read judges a row by: those of the record, and
 * the keys the query filters and sorts by, since the match tells their
 * value.
 */
export function readRequestAttributeNames(
    row: Record<string, any>,
    schema: Schema<any>,
    query: IQuery,
): string[] {
    return [...new Set([...readRecordAttributeNames(row, schema, query), ...readQueryKeys(query)])];
}
