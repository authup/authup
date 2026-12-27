/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { Query, inArray, or } from '@rapiq/core';
import type { ICondition, IQuery } from '@rapiq/core';
import type { IPermissionEvaluator } from '../evaluator/index.ts';
import { reachesRecordOneOf } from './module.ts';
import { compileQueryReach, gateQueryFields } from './query-keys.ts';
import type {
    ScopeQueryOptions,
    ScopedQuery,
    ScopedReadOptions,
    ScopedReadPage,
    ScopedReadRow,
} from './types.ts';

/**
 * Append server-derived conditions (a route realm, an owner scope, ...)
 * onto a decoded query by AND-wrapping its filter tree. A client-sent
 * condition on the same field intersects with the scope instead of
 * replacing it, and compound client trees (`or(...)`) are preserved
 * as-is. Same guarantee class as a mandatory `andWhere` at the
 * repository, expressed once in the IR. Appended conditions do not
 * pass through a decode, so the schema allow-lists do not constrain
 * them (server-derived context).
 *
 * Immutable: returns a new `Query` whose filters node is the
 * AND-wrapped successor (`IFilters.and`); every other parameter node is
 * carried over **by reference**, so the input query stays untouched and
 * nothing is copied. The node enumeration mirrors rapiq's
 * `QueryContext`: keep it in sync when the IR gains a parameter.
 *
 * Non-displaceability is structural (rapiq beta.19,
 * tada5hi/rapiq#890): filter composition is conjunctive throughout, so
 * no later composition step can drop a conjunct and the appended scope
 * needs no marker to survive.
 */
export function appendQueryConditions(query: IQuery, ...conditions: ICondition[]) : IQuery {
    return new Query({
        fields: query.fields,
        filters: query.filters.and(...conditions),
        relations: query.relations,
        pagination: query.pagination,
        sorts: query.sorts,
        groups: query.groups,
        aggregates: query.aggregates,
    });
}

function readDefinitionOwner(options: ScopeQueryOptions): Pick<ScopeQueryOptions, 'realmId' | 'clientId'> {
    return {
        ...(typeof options.realmId !== 'undefined' ? { realmId: options.realmId } : {}),
        ...(typeof options.clientId !== 'undefined' ? { clientId: options.clientId } : {}),
    };
}

/**
 * The pre-gate of a collection read. It answers the ownership term a failed
 * pre-gate narrows the read to instead of refusing, `null` when it passed.
 */
async function runPreGate(evaluator: IPermissionEvaluator, options: ScopeQueryOptions): Promise<ICondition | null> {
    try {
        // The definition owner goes to both calls: a pre-gate looking up the
        // global definition would refuse a grant of an owned one.
        await evaluator.preEvaluateOneOf({ name: options.names, ...readDefinitionOwner(options) });
    } catch (e) {
        if (!options.ownership || !options.selfService) {
            throw e;
        }

        return options.ownership;
    }

    return null;
}

async function lowerScope(
    query: IQuery,
    evaluator: IPermissionEvaluator,
    options: ScopeQueryOptions,
    narrowed: ICondition | null,
): Promise<ScopedQuery> {
    const ownership = options.ownership ?? null;

    if (narrowed) {
        return {
            query: appendQueryConditions(query, narrowed),
            post: false,
            ownership,
        };
    }

    if (options.compile === false) {
        return {
            query,
            post: false,
            ownership,
        };
    }

    const ctx = {
        name: options.names,
        ...readDefinitionOwner(options),
        ...(options.realmAttributeName ? { realmAttributeName: options.realmAttributeName } : {}),
        ...(options.clientAttributeName ? { clientAttributeName: options.clientAttributeName } : {}),
        ...(typeof options.realm !== 'undefined' ? { realm: options.realm } : {}),
    };

    let scoped = query;
    let compiled = await compileQueryReach(query, evaluator, ctx);

    // an attribute names policy never lowers: settle it field by field
    if (compiled.verdict === 'post' && options.schema) {
        const gated = await gateQueryFields(query, evaluator, ctx, {
            schema: options.schema,
            registry: options.registry,
            ownership,
        });

        if (gated) {
            scoped = gated;
            compiled = await compileQueryReach(gated, evaluator, ctx, { fieldsGated: true });
        }
    }

    switch (compiled.verdict) {
        case 'allow':
            return {
                query: scoped,
                post: false,
                ownership,
            };
        case 'conditional':
            return {
                query: appendQueryConditions(
                    scoped,
                    ownership ? or(ownership, compiled.condition) : compiled.condition,
                ),
                post: false,
                ownership,
                reach: compiled.condition,
            };
        case 'deny':
            return {
                query: appendQueryConditions(scoped, ownership ?? inArray('id', [])),
                post: false,
                ownership,
            };
        default: {
            const retain = [
                ...(typeof options.realm === 'undefined' ? [options.realmAttributeName ?? 'realmId'] : []),
                ...(options.clientAttributeName ? [options.clientAttributeName] : []),
                ...(options.retain ?? []),
            ];

            return {
                query: options.widen ? options.widen(scoped, retain) : scoped,
                post: true,
                ownership,
            };
        }
    }
}

/**
 * The gate a collection read runs, in one place: pre-gate, compile, and the
 * verdict lowered onto the query. A list and a statistic over the same
 * resource call it with the same options, so the two cannot disagree about
 * which rows the actor reaches.
 */
export async function scopeQuery(
    query: IQuery,
    evaluator: IPermissionEvaluator,
    options: ScopeQueryOptions,
): Promise<ScopedQuery> {
    return lowerScope(query, evaluator, options, await runPreGate(evaluator, options));
}

/**
 * A whole gated collection read: the scope of {@link scopeQuery}, the fetch,
 * and for a reach that did not lower the per-row check of the fetched page.
 * A query given as a function is resolved after the pre-gate, so an actor
 * without a grant is refused before its query is decoded.
 */
export async function readScoped<R extends ScopedReadPage, C = undefined>(
    query: IQuery | (() => Promise<IQuery>),
    evaluator: IPermissionEvaluator,
    options: ScopedReadOptions<R, C>,
): Promise<R> {
    const narrowed = await runPreGate(evaluator, options);
    const scope = await lowerScope(
        typeof query === 'function' ? await query() : query,
        evaluator,
        options,
        narrowed,
    );

    const page = await options.execute(scope.query);

    let { data } = page;

    if (scope.post) {
        const context = options.prepare ? await options.prepare(data) : undefined;
        const reached: ScopedReadRow<R>[] = [];

        for (const row of data) {
            if (
                await reachesRecordOneOf(evaluator, {
                    name: options.names,
                    ...readDefinitionOwner(options),
                    ...options.recordTarget(row, scope, context),
                })
            ) {
                reached.push(row);
            }
        }

        data = reached;
    }

    if (options.finish) {
        await options.finish(data, scope);
    }

    return { ...page, data };
}

/**
 * A scope a caller can execute without a per-row loop: a `post` verdict
 * narrows to the ownership term, or to nothing, the direction that cannot
 * over-disclose.
 */
export function narrowScopedQuery(scope: ScopedQuery): IQuery {
    if (!scope.post) {
        return scope.query;
    }

    return appendQueryConditions(scope.query, scope.ownership ?? inArray('id', []));
}
