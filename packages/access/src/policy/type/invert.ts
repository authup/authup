/*
 * Copyright (c) 2024-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { not } from '@rapiq/core';
import type { IPolicyEvaluator, PolicyEvaluationResult } from '../evaluation/index.ts';
import { POLICY_INVERT_KEY } from './options.ts';

function splitInvert(value: Record<string, any>) : [Record<string, any>, boolean] {
    const { [POLICY_INVERT_KEY]: invert, ...rest } = value;

    return [rest, !!invert];
}

function invertResult(result: PolicyEvaluationResult) : PolicyEvaluationResult {
    // unknown stays unknown: a result that could not be evaluated is never flipped
    if (result.unevaluable) {
        return result;
    }

    if (result.pending) {
        const {
            reachable,
            condition,
            failCondition,
            ...rest
        } = result;

        let reachableInverted : PolicyEvaluationResult['reachable'];

        if (reachable === 'pass') {
            reachableInverted = 'fail';
        } else if (reachable === 'fail') {
            reachableInverted = 'pass';
        }

        return {
            ...rest,
            ...(reachableInverted ? { reachable: reachableInverted } : {}),
            ...(failCondition ? { condition: failCondition } : {}),
            ...(condition ? { failCondition: condition } : {}),
        };
    }

    return { ...result, success: !result.success };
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

            return invert ? invertResult(result) : result;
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
