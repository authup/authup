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
import { schemaRegistry } from './module.ts';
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
 * The schemas whose rows carry keys their query does not list: a policy
 * carries every option of its type, a session token the session it is
 * owned through, a consent its client. The names a read of such a row asks
 * for are only known once the row is.
 */
const ROW_KEYED_SCHEMAS: string[] = [EntityType.POLICY, EntityType.SESSION_TOKEN, EntityType.CONSENT];

/**
 * Whether the keys a field name stands for are known without the row. They
 * are not for a whole map (`attributes`, `user.attributes`), whose keys
 * differ from row to row, nor for a row of the {@link ROW_KEYED_SCHEMAS}.
 */
function isFieldEnumerable(name: string, schema: Schema<any>): boolean {
    const segments = name.split('.');

    let current: Schema<any> | undefined = schema;

    for (let i = 0; current && i < segments.length; i++) {
        const segment = segments[i]!;

        if (current.name && ROW_KEYED_SCHEMAS.includes(current.name)) {
            return false;
        }

        if (current.fields.allowed.includes(`${segment}.*`)) {
            return i < segments.length - 1;
        }

        if (!current.hasRelationDeclaration(segment)) {
            return true;
        }

        current = schemaRegistry.get(current.mapSchema(segment));
    }

    return true;
}

/**
 * The attribute names a read of the query asks for, known before a row is:
 * the columns it projects (a decoded query lists them, the defaults and the
 * forced ones included, without the {@link ReachCheckField} columns) and
 * the keys it filters and sorts by, since the match tells their value.
 * Undefined when the query does not tell them: a field of it is not
 * enumerable (a whole map, a policy row), the query is grouped or was not
 * decoded.
 */
export function readQueryAttributeNames(query: IQuery, schema: Schema<any>): string[] | undefined {
    if (!query.fields || query.fields.value.length === 0 || isGroupedQuery(query)) {
        return undefined;
    }

    const names: string[] = [];

    for (const field of query.fields.value) {
        if (field instanceof ReachCheckField || field.internal) {
            continue;
        }

        if (!isFieldEnumerable(field.name, schema)) {
            return undefined;
        }

        names.push(field.name);
    }

    return [...new Set([...names, ...readQueryKeys(query)])];
}

/**
 * The `attributeNames` of a `scopeQuery` over rows of the schema.
 */
export function attributeNamesOf(schema: Schema<any>): (query: IQuery) => string[] | undefined {
    return (query) => readQueryAttributeNames(query, schema);
}

function readRowAttributeNames(row: Record<string, any>, query: IQuery, path?: string): string[] {
    const prefix = path ? `${path}.` : '';
    const added = (query.fields?.value ?? [])
        .filter((field) => field instanceof ReachCheckField && field.name.startsWith(prefix))
        .map((field) => field.name.substring(prefix.length));

    return Object.keys(flattenObject(row))
        .filter((name) => added.every((item) => !(name === item || name.startsWith(`${item}.`))));
}

/**
 * The attribute names a request reads of a row: what its query asks for
 * ({@link readQueryAttributeNames}), the same for every row, so the reach
 * compiled with them and the check of a row agree. Only when the query does
 * not tell them, the flattened keys the row carries (without the
 * {@link ReachCheckField} columns) and the keys the query filters and sorts
 * by.
 */
export function readRequestAttributeNames(row: Record<string, any>, query: IQuery, schema: Schema<any>): string[] {
    return readQueryAttributeNames(query, schema) ??
        [...new Set([...readRowAttributeNames(row, query), ...readQueryKeys(query)])];
}

/**
 * The attribute names a request reads of a joined row at the relation
 * `path`: the keys the row carries, without the columns the query added
 * below that path. A key the query filters or sorts by through the relation
 * is judged with the root row.
 */
export function readRelationAttributeNames(row: Record<string, any>, query: IQuery, path: string): string[] {
    return readRowAttributeNames(row, query, path);
}
