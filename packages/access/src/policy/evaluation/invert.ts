/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyEvaluationResult } from './types.ts';

type InvertFn = (input: boolean) => boolean;

export function maybeInvertPolicyOutcome(
    outcome: boolean,
    invert?: boolean | InvertFn,
) {
    if (typeof invert === 'undefined') {
        return outcome;
    }

    if (typeof invert === 'function') {
        return invert(outcome);
    }

    if (!invert) {
        return outcome;
    }

    return !outcome;
}

/**
 * The result of the inverted policy. An unknown one stays unknown: only the
 * sides of a pending result are swapped.
 */
export function invertPolicyResult(result: PolicyEvaluationResult) : PolicyEvaluationResult {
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
