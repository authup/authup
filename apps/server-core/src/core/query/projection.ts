/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { readQueryKeys } from '@authup/access';
import { flattenObject, isObject } from '@authup/kit';
import {
    Field,
    Fields,
    Query,
    isGroupedQuery,
} from '@rapiq/core';
import type { IQuery, Schema } from '@rapiq/core';
import { EntityType } from '@authup/core-kit';
import type { RecordCheckFields } from './types.ts';

/**
 * A column a sparse `fields` projection did not ask for, loaded only so the
 * per-row check of its row sees the whole row. Removed again by
 * {@link trimReachCheckFields} once the check ran.
 */
export class ReachCheckField extends Field {}

/**
 * The columns a per-row check reads although no unprojected read loads them:
 * a policy can be written against such a column, so the check must see its
 * value. Declared one by one, never derived from a schema's allowed list,
 * which also names columns no check may load (a gated secret, key material).
 * A schema named here declares its default columns.
 */
export const RECORD_CHECK_FIELDS: RecordCheckFields = { [EntityType.USER]: ['email'] };

/**
 * The columns an unprojected join of the schema loads (its defaults, else
 * every allowed column), or undefined when the schema does not enumerate
 * them.
 */
export function readDefaultFieldNames(schema: Schema<any>): string[] | undefined {
    if (schema.fields.hasDefaults()) {
        return schema.fields.default;
    }

    if (!schema.fields.allowedIsUndefined) {
        return schema.fields.allowed;
    }

    return undefined;
}

function trimPath(value: unknown, segments: string[], column: string): void {
    if (Array.isArray(value)) {
        for (const item of value) {
            trimPath(item, segments, column);
        }

        return;
    }

    if (!isObject(value)) {
        return;
    }

    if (segments.length === 0) {
        Reflect.deleteProperty(value, column);

        return;
    }

    const [head, ...rest] = segments;

    trimPath((value as Record<string, any>)[head!], rest, column);
}

/**
 * Remove every {@link ReachCheckField} column from the rows, so the
 * response carries the projection the request asked for.
 */
export function trimReachCheckFields(rows: Record<string, any>[], query: IQuery): void {
    if (!query.fields) {
        return;
    }

    for (const field of query.fields.value) {
        if (!(field instanceof ReachCheckField)) {
            continue;
        }

        const segments = field.name.split('.');
        const column = segments.pop()!;

        trimPath(rows, segments, column);
    }
}

/**
 * Widen a root projection to the schema's whole default row plus the columns
 * {@link RECORD_CHECK_FIELDS} declares for it, so a per-row check evaluates
 * the row rather than the requested part of it: a column the read left out
 * would read as null there. An unprojected read carries its default columns
 * already and gains the declared ones. The added columns are
 * {@link ReachCheckField}s, removed again after the check. A column in
 * `retain` is one the repository loads for every read and the response
 * carries; it is added as a requested column. A grouped query has no rows to
 * check and is returned as is.
 */
export function widenSparseRootProjection(
    query: IQuery,
    schema: Schema<any>,
    retain: string[] = [],
): IQuery {
    if (!query.fields || query.fields.value.length === 0 || isGroupedQuery(query)) {
        return query;
    }

    const requested = new Set<string>();

    for (const field of query.fields.value) {
        if (!field.name.includes('.')) {
            requested.add(field.name);
        }
    }

    const added: Field[] = [];

    for (const name of readDefaultFieldNames(schema) ?? []) {
        if (requested.has(name)) {
            continue;
        }

        added.push(retain.includes(name) ? new Field(name) : new ReachCheckField(name));
    }

    for (const name of RECORD_CHECK_FIELDS[schema.name as `${EntityType}`] ?? []) {
        if (!requested.has(name)) {
            added.push(new ReachCheckField(name));
        }
    }

    if (added.length === 0) {
        return query;
    }

    return new Query({
        fields: new Fields([...query.fields.value, ...added]),
        filters: query.filters,
        relations: query.relations,
        pagination: query.pagination,
        sorts: query.sorts,
        groups: query.groups,
        aggregates: query.aggregates,
    });
}

/**
 * The `widen` of a `scopeQuery` over rows of the schema: a `post`
 * verdict then answers a query widened by {@link widenSparseRootProjection},
 * and the caller trims the rows it returns ({@link trimReachCheckFields}).
 */
export function widenToSchema(schema: Schema<any>): (query: IQuery, retain: string[]) => IQuery {
    return (query, retain) => widenSparseRootProjection(query, schema, retain);
}

/**
 * The attribute names a record read answers, as a list read of the schema
 * names them: a column by its name (a stored document too, never the keys
 * inside it), a map the schema allows by its keys (`attributes.salary`) and
 * a loaded relation by its columns (`realm.name`, or `realm` when absent).
 * With the `query` of the read, the {@link ReachCheckField} columns loaded
 * for the check alone are left out.
 */
export function readRecordAttributeNames(row: Record<string, any>, schema: Schema<any>, query?: IQuery): string[] {
    const added = (query?.fields?.value ?? [])
        .filter((field) => field instanceof ReachCheckField)
        .map((field) => field.name);

    const names: string[] = [];

    for (const [key, value] of Object.entries(row)) {
        if (added.includes(key)) {
            continue;
        }

        const isNamespace = schema.fields.allowed.includes(`${key}.*`) || schema.hasRelationDeclaration(key);

        if (isNamespace && isObject(value)) {
            names.push(...Object.keys(value).map((item) => `${key}.${item}`));
        } else {
            names.push(key);
        }
    }

    return names;
}

/**
 * The attribute names a request reads of the row: the flattened keys the
 * response carries (without the {@link ReachCheckField} columns of the
 * query) and the keys the query filters and sorts by, since the match tells
 * their value. A joined row names the relation `path` it sits at, and reads
 * the columns the query added below that path; a key through the relation is
 * judged with the root row.
 */
export function readRequestAttributeNames(row: Record<string, any>, query: IQuery, path?: string): string[] {
    const prefix = path ? `${path}.` : '';
    const added = (query.fields?.value ?? [])
        .filter((field) => field instanceof ReachCheckField && field.name.startsWith(prefix))
        .map((field) => field.name.substring(prefix.length));

    const names = Object.keys(flattenObject(row))
        .filter((name) => added.every((item) => !(name === item || name.startsWith(`${item}.`))));

    return path ? names : [...new Set([...names, ...readQueryKeys(query)])];
}
