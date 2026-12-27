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
import type { IPermissionEvaluator } from '@authup/access';
import { readRecordAttributeNames } from './names.ts';
import type { RecordReadContext } from './types.ts';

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
