/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ErrorCode } from '@authup/errors';
import { defineIssueItem } from '@ebec/core';
import type { PolicyEvaluationContext, PolicyEvaluationResult } from '../evaluation/index.ts';
import type { PolicyIssue } from '../issue/index.ts';
import { PolicyError, isPolicyError } from '../error/index.ts';
import type { BasePolicy } from '../types.ts';
import { isPolicyResultUndecided, readPolicyErrorMessage } from './helpers.ts';
import { LocalPolicyDecisionPoint } from './local.ts';
import type { IPolicyDecisionPoint, IPolicyEngine, PolicyEngineOptions } from './types.ts';

/**
 * The policy engine decides whether a policy tree permits an access, by
 * asking its decision points in order: the next one only while the result is
 * undecided because a node had no evaluator. The last result is the answer.
 */
export class PolicyEngine implements IPolicyEngine {
    protected decisionPoints : IPolicyDecisionPoint[];

    constructor(options: PolicyEngineOptions = {}) {
        this.decisionPoints = options.decisionPoints && options.decisionPoints.length > 0 ?
            [...options.decisionPoints] :
            [new LocalPolicyDecisionPoint()];
    }

    async evaluate(policy: BasePolicy, ctx: PolicyEvaluationContext) : Promise<PolicyEvaluationResult> {
        let output : PolicyEvaluationResult | undefined;

        for (const decisionPoint of this.decisionPoints) {
            const result = await decisionPoint.decide(policy, ctx);

            if (!result) {
                continue;
            }

            output = result;

            if (!isPolicyResultUndecided(result, ctx)) {
                break;
            }
        }

        if (output) {
            return output;
        }

        return {
            success: false,
            unevaluable: true,
            issues: [
                defineIssueItem({
                    path: policy.type ? [policy.type] : [],
                    message: 'No decision point decided the policy.',
                    code: ErrorCode.POLICY_EVALUATOR_NOT_FOUND,
                }),
            ],
        };
    }

    async evaluateOrFail(policy: BasePolicy, ctx: PolicyEvaluationContext) : Promise<void> {
        const issues : PolicyIssue[] = [];

        try {
            const outcome = await this.evaluate(policy, ctx);

            if (outcome.success) {
                return;
            }

            if (outcome.issues) {
                issues.push(...outcome.issues);
            }
        } catch (e) {
            if (isPolicyError(e)) {
                throw e;
            }

            // Surface non-PolicyError throws (DB failures, validator crashes, etc.)
            // as issues so the root cause is visible instead of being swallowed
            // behind a generic policy failure.
            issues.push(defineIssueItem({
                path: policy.type ? [policy.type] : [],
                message: readPolicyErrorMessage(e),
                code: ErrorCode.POLICY_EVALUATOR_NOT_PROCESSABLE,
            }));
        }

        throw new PolicyError(`The policy ${policy.type} evaluation failed.`, undefined, issues);
    }
}
