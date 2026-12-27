/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isFilter, isFilters } from '@rapiq/core';
import type { ICondition, IQuery } from '@rapiq/core';
import { BuiltInPolicyType, PolicyData } from '../../policy/index.ts';
import { isPermissionError } from '../error/index.ts';
import type { IPermissionEvaluator, PermissionCompileContext, PermissionCompileResult } from '../evaluator/index.ts';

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
 * Compile the reach of a list read, given the query it serves.
 *
 * An attribute names policy is a predicate over the names a read asks for,
 * not over a row. With `attributeNames`, every name the response carries,
 * it is settled here together with the keys the query filters and sorts by
 * (the rows they select tell their value): a grant whose policy withholds a
 * name reaches no row, and what is left of the reach lowers like any other.
 * The list must be whole, since a names list decides alone.
 *
 * Without it such a policy stays pending and the reach is decided per row
 * (`post`), unless no grant lets the actor read every key of the query:
 * the reach is `deny` then, as the rows of a page would all be dropped
 * while its total still counted them.
 */
export async function compileQueryReach(
    query: IQuery,
    evaluator: IPermissionEvaluator,
    ctx: PermissionCompileContext,
    options: { attributeNames?: string[] } = {},
): Promise<PermissionCompileResult> {
    if (options.attributeNames) {
        const data = ctx.data ? ctx.data.clone() : new PolicyData();

        data.set(BuiltInPolicyType.ATTRIBUTE_NAMES, [...new Set([...options.attributeNames, ...readQueryKeys(query)])]);

        return evaluator.compile({ ...ctx, data });
    }

    const compiled = await evaluator.compile(ctx);

    if (compiled.verdict !== 'post' || await areQueryKeysReadable(query, evaluator, ctx)) {
        return compiled;
    }

    return { verdict: 'deny' };
}
