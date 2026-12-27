/*
 * Copyright (c) 2024-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { not } from '@rapiq/core';
import type { IPolicyEvaluator } from '../evaluation/index.ts';
import { invertPolicyResult } from '../evaluation/invert.ts';
import { POLICY_INVERT_KEY } from './options.ts';

function splitInvert(value: Record<string, any>) : [Record<string, any>, boolean] {
    const { [POLICY_INVERT_KEY]: invert, ...rest } = value;

    return [rest, !!invert];
}

/**
 * An evaluator that never sees `invert`: the policy it is handed carries
 * none, and the outcome is inverted here. So an evaluator that ignores
 * `invert` honours it, and one that applies it itself does not apply it
 * twice.
 */
export function withPolicyInvert(evaluator: IPolicyEvaluator) : IPolicyEvaluator {
    const output : IPolicyEvaluator = {
        async evaluate(value, context) {
            const [policy, invert] = splitInvert(value);
            const result = await evaluator.evaluate(policy, context);

            return invert ? invertPolicyResult(result) : result;
        },
    };

    if (evaluator.requires) {
        output.requires = (value) => evaluator.requires!(value);
    }

    if (evaluator.toCondition) {
        output.toCondition = async (value, context) => {
            const [policy, invert] = splitInvert(value);
            const condition = await evaluator.toCondition!(policy, context);

            if (!condition) {
                return null;
            }

            return invert ? not(condition) : condition;
        };
    }

    return output;
}
