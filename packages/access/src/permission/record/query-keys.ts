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
import type { QueryFieldsGateOptions } from './types.ts';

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
async function narrowQueryFields(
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
 * Settle the attribute names policies of the grants field by field, for a
 * reach that compiled to `post`: answers the query with every projected
 * field narrowed to the rows the actor may read it on
 * ({@link narrowQueryFields}). Such a policy is a predicate over the names a
 * read asks for, not over a row, so it then decides which fields a row
 * shows, never whether the row is read. The query given is left as it is.
 *
 * Undefined when the fields can not be settled before the rows are known:
 * the query projects a whole map or is grouped, a field of a related row is
 * withheld, or another policy keeps the reach or a field from lowering. The
 * rows are then checked one by one, as without this step.
 *
 * Compile the reach of the query answered again, with `fieldsGated`. Only a
 * `post` reach needs the step: any other verdict holds no pending policy.
 */
export async function gateQueryFields(
    query: IQuery,
    evaluator: IPermissionEvaluator,
    ctx: PermissionCompileContext,
    options: QueryFieldsGateOptions,
): Promise<IQuery | undefined> {
    if (!isQueryGateable(query, options.schema, options.registry)) {
        return undefined;
    }

    // still `post` with the names settled: another policy does not lower,
    // and the check of a row reads the whole row
    const reach = await evaluator.compile(withAttributeNames(ctx, readQueryKeys(query)));

    if (reach.verdict === 'post') {
        return undefined;
    }

    return narrowQueryFields(
        query,
        evaluator,
        ctx,
        options.ownership ?? null,
        options.schema,
    );
}

/**
 * Compile the reach of a list read, given the query it serves.
 *
 * With `fieldsGated` the fields of the query were settled by
 * {@link gateQueryFields}, so the attribute names policies only judge the
 * keys the query filters and sorts by (a match tells their value: a grant
 * that withholds one reaches no row) and the reach lowers like any other.
 *
 * Without it such a policy leaves the reach undecided (`post`) and the rows
 * are checked one by one, unless no grant lets the actor read every key of
 * the query: the reach is `deny` then, as every row of a page would be
 * dropped while its total still counted them.
 */
export async function compileQueryReach(
    query: IQuery,
    evaluator: IPermissionEvaluator,
    ctx: PermissionCompileContext,
    options: { fieldsGated?: boolean } = {},
): Promise<PermissionCompileResult> {
    if (options.fieldsGated) {
        return evaluator.compile(withAttributeNames(ctx, readQueryKeys(query)));
    }

    const compiled = await evaluator.compile(ctx);

    if (compiled.verdict !== 'post' || await areQueryKeysReadable(query, evaluator, ctx)) {
        return compiled;
    }

    return { verdict: 'deny' };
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
 * Apply the field verdicts of a query {@link gateQueryFields} answered to
 * rows fetched without them (a record read checks the whole row first):
 * removes, in place, what the actor may not read of each row.
 */
export function redactGatedFields(query: IQuery, rows: unknown[]): void {
    // the conditions first: one may read a column that is excluded itself
    redactFieldConditions(query.fields, rows);

    for (const field of query.fields.value) {
        if (field.operator === FieldOperator.EXCLUDE) {
            removePath(rows, field.name.split('.'));
        }
    }
}
