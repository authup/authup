/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    Field,
    FieldOperator,
    Fields,
    Query,
    and,
    isFilter,
    isFilters,
    isGroupedQuery,
    or,
    serialize,
} from '@rapiq/core';
import { redactFieldConditions } from '@rapiq/adapter-memory';
import type {
    ICondition,
    IField,
    IQuery,
    Schema,
    SchemaRegistry,
} from '@rapiq/core';
import { BuiltInPolicyType, PolicyData } from '../../policy/index.ts';
import { isPermissionError } from '../error/index.ts';
import type { IPermissionEvaluator, PermissionCompileContext, PermissionCompileResult } from '../evaluator/index.ts';
import type { QueryReach, QueryReachOptions } from './types.ts';

function collectFilterKeys(node: ICondition, prefix: string, output: Set<string>): void {
    if (isFilter(node)) {
        const key = prefix ? `${prefix}.${node.field}` : node.field;

        output.add(key);

        if (node.operator === 'elemMatch' && typeof node.value === 'object' && node.value !== null) {
            collectFilterKeys(node.value as ICondition, key, output);
        }

        return;
    }

    if (isFilters(node)) {
        for (const child of node.value) {
            collectFilterKeys(child, prefix, output);
        }
    }
}

/**
 * The keys a query filters (at any depth) and sorts by.
 */
export function readQueryKeys(query: IQuery): string[] {
    const keys = new Set<string>();

    if (query.filters) {
        collectFilterKeys(query.filters, '', keys);
    }

    if (query.sorts) {
        for (const sort of query.sorts.value) {
            keys.add(sort.name);
        }
    }

    return [...keys];
}

async function areQueryKeysReadable(
    query: IQuery,
    evaluator: IPermissionEvaluator,
    ctx: PermissionCompileContext,
): Promise<boolean> {
    const keys = readQueryKeys(query);

    if (keys.length === 0) {
        return true;
    }

    try {
        await evaluator.preEvaluateOneOf({
            name: ctx.name,
            ...(typeof ctx.realmId !== 'undefined' ? { realmId: ctx.realmId } : {}),
            ...(typeof ctx.clientId !== 'undefined' ? { clientId: ctx.clientId } : {}),
            data: new PolicyData({ [BuiltInPolicyType.ATTRIBUTE_NAMES]: keys }),
        });
    } catch (error) {
        if (isPermissionError(error)) {
            return false;
        }

        throw error;
    }

    return true;
}

/**
 * Whether a field name reads a whole map (`attributes`). With a registry
 * the map of a related row is recognized too (`user.attributes`).
 */
function isMapField(name: string, schema: Schema<any>, registry?: SchemaRegistry): boolean {
    const segments = name.split('.');

    let current: Schema<any> | undefined = schema;

    for (let i = 0; current && i < segments.length; i++) {
        const segment = segments[i]!;

        if (current.fields.allowed.includes(`${segment}.*`)) {
            return i === segments.length - 1;
        }

        if (!registry || !current.hasRelationDeclaration(segment)) {
            return false;
        }

        current = registry.get(current.mapSchema(segment));
    }

    return false;
}

/**
 * Whether every field the query projects stands for one attribute name. A
 * whole map (`attributes`) holds keys only its rows tell, and a grouped or
 * undecoded query projects no field. A column that stores a document is one
 * field: its name is judged, not the keys of the document.
 */
function isQueryGateable(query: IQuery, schema: Schema<any>, registry?: SchemaRegistry): boolean {
    if (!query.fields || query.fields.value.length === 0 || isGroupedQuery(query)) {
        return false;
    }

    return query.fields.value.every((field) => field.internal || !isMapField(field.name, schema, registry));
}

function withAttributeNames(ctx: PermissionCompileContext, names: string[]): PermissionCompileContext {
    const data = ctx.data ? ctx.data.clone() : new PolicyData();

    data.set(BuiltInPolicyType.ATTRIBUTE_NAMES, names);

    return { ...ctx, data };
}

/**
 * The rows on which the actor may read the attribute `name`, given the
 * reach of the `rows` when no name is withheld: `true` for every row the
 * actor reaches, `false` for none, else their condition. Undefined when
 * they are not decided without the row.
 */
async function compileFieldReach(
    evaluator: IPermissionEvaluator,
    ctx: PermissionCompileContext,
    name: string,
    ownership: ICondition | null,
    rows: PermissionCompileResult,
): Promise<ICondition | boolean | undefined> {
    const compiled = await evaluator.compile(withAttributeNames(ctx, [name]));

    // The name is read on the very rows the actor reaches: no grant
    // withholds it, so the field needs no condition of its own. One that
    // only repeated the reach of the rows would make every field of an
    // included relation look withheld.
    if (serialize(compiled) === serialize(rows)) {
        return true;
    }

    switch (compiled.verdict) {
        case 'allow':
            return true;
        case 'conditional':
            return ownership ? or(ownership, compiled.condition) : compiled.condition;
        case 'deny':
            return ownership ?? false;
        default:
            // a grant that allows the name does not lower: only a row tells
            return undefined;
    }
}

/**
 * The query with every projected field narrowed to the rows the actor may
 * read it on: a field no grant allows is excluded (one the schema forces is
 * fetched for the server alone, `internal`), one a grant allows for some
 * rows carries their condition.
 *
 * Undefined when a field of a related row is not readable on every row (the
 * condition of such a field is read against the related row, so the rows of
 * the query it holds for can not be expressed on it), or when the rows a
 * field is readable on are not decided without the row.
 */
async function gateQueryFields(
    query: IQuery,
    evaluator: IPermissionEvaluator,
    ctx: PermissionCompileContext,
    ownership: ICondition | null,
    schema: Schema<any>,
): Promise<IQuery | undefined> {
    const fields: IField[] = [];

    const rows = await evaluator.compile(withAttributeNames(ctx, []));

    for (const field of query.fields.value) {
        if (field.internal) {
            fields.push(field);

            continue;
        }

        const reach = await compileFieldReach(evaluator, ctx, field.name, ownership, rows);

        if (reach === true) {
            fields.push(field);
        } else if (typeof reach === 'undefined' || schema.hasRelationDeclaration(field.name.split('.')[0]!)) {
            return undefined;
        } else if (reach === false) {
            // excluded, or for a column the schema forces fetched for the
            // server alone
            fields.push(schema.fields.required.includes(field.name) ?
                new Field(field.name, field.operator, undefined, undefined, true) :
                new Field(field.name, FieldOperator.EXCLUDE));
        } else {
            fields.push(new Field(
                field.name,
                field.operator,
                field.condition ? and(field.condition, reach) : reach,
                field.nameSuffixCondition,
            ));
        }
    }

    return new Query({
        fields: new Fields(fields),
        filters: query.filters,
        relations: query.relations,
        pagination: query.pagination,
        sorts: query.sorts,
        groups: query.groups,
        aggregates: query.aggregates,
    });
}

/**
 * Compile the reach of a list read, given the query it serves.
 *
 * An attribute names policy is a predicate over the names a read asks for,
 * not over a row, so it leaves the reach undecided (`post`). With `schema`
 * it is settled field by field instead ({@link gateQueryFields}): the
 * policy then decides which fields a row shows, never whether the row is
 * read, and the reach lowers like any other. The keys the query filters and
 * sorts by still narrow the rows, since a match tells their value: a grant
 * that withholds one reaches no row.
 *
 * Without `schema`, for a query whose fields do not name its keys (a whole
 * map, a grouped query), when a field of a related row is withheld, or when
 * another policy does not lower either, the reach stays `post` and the
 * rows are checked one by one, unless no grant lets the actor read every key
 * of the query: the reach is `deny` then, as every row of a page would be
 * dropped while its total still counted them.
 */
export async function compileQueryReach(
    query: IQuery,
    evaluator: IPermissionEvaluator,
    ctx: PermissionCompileContext,
    options: QueryReachOptions = {},
): Promise<QueryReach> {
    const compiled = await evaluator.compile(ctx);

    // an attribute names policy never lowers, any other verdict holds none
    if (compiled.verdict !== 'post') {
        return {
            compiled,
            query,
            gated: false,
        };
    }

    if (options.schema && isQueryGateable(query, options.schema, options.registry)) {
        const reach = await evaluator.compile(withAttributeNames(ctx, readQueryKeys(query)));

        // still `post`: another policy does not lower, and the check of a
        // row reads the whole row, so the fields stay as they are
        const gated = reach.verdict === 'post' ?
            undefined :
            await gateQueryFields(
                query,
                evaluator,
                ctx,
                options.ownership ?? null,
                options.schema,
            );

        if (gated) {
            return {
                compiled: reach,
                query: gated,
                gated: true,
            };
        }
    }

    return {
        compiled: await areQueryKeysReadable(query, evaluator, ctx) ? compiled : { verdict: 'deny' },
        query,
        gated: false,
    };
}

function removePath(value: unknown, segments: string[]): void {
    if (Array.isArray(value)) {
        for (const item of value) {
            removePath(item, segments);
        }

        return;
    }

    if (typeof value !== 'object' || value === null) {
        return;
    }

    const [head, ...rest] = segments;

    if (rest.length === 0) {
        Reflect.deleteProperty(value, head!);

        return;
    }

    removePath(Reflect.get(value, head!), rest);
}

/**
 * Apply the field verdicts of a gated reach to rows fetched without them
 * (a record read checks the whole row first): removes, in place, what the
 * actor may not read of each row.
 */
export function redactQueryReachFields(reach: QueryReach, rows: unknown[]): void {
    if (!reach.gated) {
        return;
    }

    // the conditions first: one may read a column that is excluded itself
    redactFieldConditions(reach.query.fields, rows);

    for (const field of reach.query.fields.value) {
        if (field.operator === FieldOperator.EXCLUDE) {
            removePath(rows, field.name.split('.'));
        }
    }
}
