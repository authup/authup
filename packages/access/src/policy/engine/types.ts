/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyEvaluationContext, PolicyEvaluationResult } from '../evaluation/index.ts';
import type { BasePolicy } from '../types.ts';

/**
 * Decides a policy tree: in this process over the evaluators of each policy
 * type (`LocalPolicyDecisionPoint`), or by asking another service. A policy
 * engine asks its decision points in order, and only ever about a whole
 * tree: nested nodes are decided inside the local one.
 */
export interface IPolicyDecisionPoint {
    /**
     * The result, or undefined to leave the decision to the next decision
     * point (e.g. the service gave no answer).
     */
    decide(policy: BasePolicy, ctx: PolicyEvaluationContext) : Promise<PolicyEvaluationResult | undefined>;
}

export type PolicyEngineOptions = {
    /**
     * Asked in order; the next only while the result is undecided because a
     * node had no evaluator. Default: a local decision point without
     * evaluators.
     */
    decisionPoints?: IPolicyDecisionPoint[],
};

export interface IPolicyEngine {
    evaluate(policy: BasePolicy, options: PolicyEvaluationContext) : Promise<PolicyEvaluationResult>;

    evaluateOrFail(policy: BasePolicy, options: PolicyEvaluationContext) : Promise<void>;
}
