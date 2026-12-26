/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    ErrorCode,
    ParseError,
    isFilter,
    isFilters,
} from '@rapiq/core';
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
 * Compile the reach of a list read, given the query it serves. The rows a
 * filter or a sort selects tell the value of its key, so a key an attribute
 * names policy withholds must not select them: when no grant lets the actor
 * read every key, the query is refused, or the reach is `deny` for a
 * `selfService` list, which then serves the actor's own rows. Policies that
 * need the row stay pending: a key withheld for some rows only is decided
 * per row, which takes {@link readQueryKeys} among the attribute names.
 */
export async function compileQueryReach(
    query: IQuery,
    evaluator: IPermissionEvaluator,
    ctx: PermissionCompileContext,
    options: { selfService?: boolean } = {},
): Promise<PermissionCompileResult> {
    const compiled = await evaluator.compile(ctx);

    // an attribute names policy never lowers, any other verdict holds none
    if (compiled.verdict !== 'post' || await areQueryKeysReadable(query, evaluator, ctx)) {
        return compiled;
    }

    if (options.selfService) {
        return { verdict: 'deny' };
    }

    throw new ParseError({
        message: 'The query filters or sorts by a key the actor is not permitted to read.',
        code: ErrorCode.KEY_VALIDATE_REJECTED,
    });
}
