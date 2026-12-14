/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Issue } from '@ebec/core';
import { ErrorCode } from '@authup/errors';
import { isObject } from '@authup/kit';
import type { PolicyEvaluationContext, PolicyEvaluationResult } from '../evaluation/index.ts';
import { PolicyIssueCode } from '../issue/index.ts';

// Cross-realm-safe extraction of an error message from an unknown thrown
// value. `instanceof Error` is unreliable across module boundaries (different
// realms, dual-bundled packages), so we duck-type on the `message` shape.
export function readPolicyErrorMessage(value: unknown): string {
    if (isObject(value) && typeof value.message === 'string') {
        return value.message;
    }

    return String(value);
}

const EVALUATOR_MISSING_CODES = new Set<string>([
    ErrorCode.POLICY_EVALUATOR_NOT_FOUND,
    PolicyIssueCode.EVALUATOR_NOT_FOUND,
]);

function hasEvaluatorMissing(issues: Issue[] | undefined) : boolean {
    if (!issues) {
        return false;
    }

    return issues.some((issue) => (typeof issue.code === 'string' && EVALUATOR_MISSING_CODES.has(issue.code)) ||
        ('issues' in issue && Array.isArray(issue.issues) && hasEvaluatorMissing(issue.issues as Issue[])));
}

/**
 * Whether a result leaves the decision to the next decision point: a node
 * had no evaluator, and the result is not evaluable or, for a compilation,
 * short of a pass (a condition such as own realm reach may already have
 * folded that node into a fail). Anything settled, a false included, is
 * final.
 */
export function isPolicyResultUndecided(result: PolicyEvaluationResult, ctx: PolicyEvaluationContext) : boolean {
    if (!hasEvaluatorMissing(result.issues)) {
        return false;
    }

    return ctx.withConditions ? !result.success : !!result.unevaluable;
}
