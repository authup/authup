/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '../built-in/index.ts';
import { PolicyDefaultEvaluators, PolicyDefaultValidators } from '../constants.ts';
import { definePolicyType } from './module.ts';
import type { PolicyDataKeyDescriptor, PolicyTypeDefinition } from './types.ts';

const DATE_TIME : PolicyDataKeyDescriptor = {
    kind: 'value',
    schema: { type: 'string', format: 'date-time' },
};

const DATA : Record<BuiltInPolicyType, Record<string, PolicyDataKeyDescriptor>> = {
    [BuiltInPolicyType.COMPOSITE]: {},
    [BuiltInPolicyType.ATTRIBUTES]: { [BuiltInPolicyType.ATTRIBUTES]: { kind: 'record' } },
    [BuiltInPolicyType.ATTRIBUTE_NAMES]: {
        [BuiltInPolicyType.ATTRIBUTE_NAMES]: { kind: 'recordKeys' },
        [BuiltInPolicyType.ATTRIBUTES]: { kind: 'record' },
    },
    [BuiltInPolicyType.DATE]: { [BuiltInPolicyType.DATE]: DATE_TIME },
    [BuiltInPolicyType.TIME]: { [BuiltInPolicyType.TIME]: DATE_TIME },
    [BuiltInPolicyType.IDENTITY]: { [BuiltInPolicyType.IDENTITY]: { kind: 'identity' } },
    [BuiltInPolicyType.PERMISSION_BINDING]: {
        [BuiltInPolicyType.PERMISSION_BINDING]: { kind: 'permissionBinding' },
        [BuiltInPolicyType.IDENTITY]: { kind: 'identity' },
    },
    [BuiltInPolicyType.REALM_MATCH]: {
        [BuiltInPolicyType.IDENTITY]: { kind: 'identity' },
        [BuiltInPolicyType.ATTRIBUTES]: { kind: 'record' },
        [BuiltInPolicyType.REALM_MATCH]: {
            kind: 'value',
            schema: {
                anyOf: [
                    { type: 'string' },
                    { type: 'array', items: { type: 'string' } },
                    { type: 'null' },
                ],
            },
        },
    },
    [BuiltInPolicyType.CLIENT_MATCH]: {
        [BuiltInPolicyType.IDENTITY]: { kind: 'identity' },
        [BuiltInPolicyType.CLIENT_MATCH]: {
            kind: 'value',
            schema: { anyOf: [{ type: 'string' }, { type: 'null' }] },
        },
    },
};

/**
 * Every built-in policy type, holding the instances of
 * `PolicyDefaultValidators` and `PolicyDefaultEvaluators`. Their options are
 * not described: each has a form of its own.
 */
export const PolicyDefaultTypes : readonly PolicyTypeDefinition[] = Object.freeze(
    (Object.values(BuiltInPolicyType) as BuiltInPolicyType[]).map((type) => definePolicyType({
        type,
        validator: PolicyDefaultValidators[type]!,
        evaluator: PolicyDefaultEvaluators[type],
        options: null,
        data: DATA[type],
    })),
);
