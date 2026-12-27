/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    BuiltInPolicyType,
    evaluateRecord,
    evaluateRecordOneOf,
    isPermissionAttributesError,
} from '@authup/access';
import type { IPermissionEvaluator, PolicyInput } from '@authup/access';
import type { IQuery, Schema } from '@rapiq/core';
import { readRecordAttributeNames, readRequestAttributeNames } from './names.ts';
import type { RecordReadContext } from './types.ts';

/** The policy data the per-row check of a list read judges a row of the schema by. */
export function buildRequestPolicyData(row: Record<string, any>, schema: Schema<any>, query: IQuery): PolicyInput {
    return {
        [BuiltInPolicyType.ATTRIBUTES]: row,
        [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRequestAttributeNames(row, schema, query),
    };
}

/**
 * The gate of a record read: throws unless the actor reaches the record, and
 * answers the names of the attributes withheld from it. The read answers
 * `omitRecordAttributes(record, names)`, a copy, once every step that needs
 * the whole record ran.
 */
export async function readWithheldAttributes(
    evaluator: IPermissionEvaluator,
    ctx: RecordReadContext,
): Promise<string[]> {
    const {
        name,
        record,
        schema,
        query,
        ...target
    } = ctx;
    const data = {
        [BuiltInPolicyType.ATTRIBUTES]: record,
        [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRecordAttributeNames(record, schema, query),
    };

    try {
        await (Array.isArray(name) ?
            evaluateRecordOneOf(evaluator, {
                name,
                ...target,
                data,
            }) :
            evaluateRecord(evaluator, {
                name,
                ...target,
                data,
            }));
    } catch (e) {
        if (!isPermissionAttributesError(e)) {
            throw e;
        }

        return e.names;
    }

    return [];
}
