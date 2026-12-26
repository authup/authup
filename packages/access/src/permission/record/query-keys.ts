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
import type { IPermissionEvaluator } from '../evaluator/index.ts';
import type { ScopeQueryOptions } from './types.ts';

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

/**
 * Refuse a query that filters or sorts by a key no grant of the actor lets
 * it read. The rows a filter matches tell the value of its key, so a key an
 * attribute names policy withholds must not select them. Policies that need
 * the row stay pending and pass: a key only some rows withhold is decided
 * per row, which takes {@link readQueryKeys} among the attribute names.
 */
export async function assertQueryKeysReadable(
    query: IQuery,
    evaluator: IPermissionEvaluator,
    options: Pick<ScopeQueryOptions, 'names' | 'realmId' | 'clientId'>,
): Promise<void> {
    const keys = readQueryKeys(query);

    if (keys.length === 0) {
        return;
    }

    try {
        await evaluator.preEvaluateOneOf({
            name: options.names,
            ...(typeof options.realmId !== 'undefined' ? { realmId: options.realmId } : {}),
            ...(typeof options.clientId !== 'undefined' ? { clientId: options.clientId } : {}),
            data: new PolicyData({ [BuiltInPolicyType.ATTRIBUTE_NAMES]: keys }),
        });
    } catch (error) {
        if (!isPermissionError(error)) {
            throw error;
        }

        throw new ParseError({
            message: 'The query filters or sorts by a key the actor is not permitted to read.',
            code: ErrorCode.KEY_VALIDATE_REJECTED,
        });
    }
}
