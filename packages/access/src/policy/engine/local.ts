/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ErrorCode } from '@authup/errors';
import { defineIssueItem } from '@ebec/core';
import { not } from '@rapiq/core';
import type {
    IPolicyEvaluator,
    PolicyEvaluationContext,
    PolicyEvaluationResult,
    PolicyEvaluators,
} from '../evaluation/index.ts';
import type { PolicyIssue } from '../issue/index.ts';
import { PolicyIssueCode, definePolicyIssueItem } from '../issue/index.ts';
import type { IPolicyDecisionPoint } from './types.ts';
import type { BasePolicy } from '../types.ts';
import { readPolicyErrorMessage } from './helpers.ts';

/**
 * The decision point in this process: it decides a policy tree with the
 * evaluator registered for each policy type, and a node whose type has none
 * is not evaluable.
 */
export class LocalPolicyDecisionPoint implements IPolicyDecisionPoint {
    protected evaluators : Record<string, IPolicyEvaluator>;

    constructor(evaluators: PolicyEvaluators = {}) {
        // A COPY, never the caller's object: `registerEvaluator` writes into
        // this map, and every decision point is constructed from the shared
        // `PolicyDefaultEvaluators` constant. Held by reference, one decision
        // point's registration reached every other one in the process. Two
        // applications in one process then shared whichever permission-binding
        // evaluator was built last, and the older one evaluated its grants
        // against the newer one's database.
        this.evaluators = { ...evaluators };
    }

    public registerEvaluator(
        type: string,
        evaluator: IPolicyEvaluator,
    ) : void {
        this.evaluators[type] = evaluator;
    }

    public registerEvaluators(evaluators: PolicyEvaluators) {
        const keys = Object.keys(evaluators);

        for (const key of keys) {
            this.registerEvaluator(key, evaluators[key]!);
        }
    }

    async decide(policy: BasePolicy, ctx: PolicyEvaluationContext) : Promise<PolicyEvaluationResult> {
        // Infrastructure errors (no type, no evaluator, evaluator threw) MUST
        // fail closed regardless of `policy.invert`. Inverting an error path
        // would silently grant access on misconfiguration — with `invert: true`
        // an unregistered policy type would return success: true.
        if (!policy.type) {
            return {
                success: false,
                unevaluable: true,
                issues: [
                    defineIssueItem({
                        path: [],
                        message: 'The policy can not be handled by any evaluator.',
                        code: ErrorCode.POLICY_EVALUATOR_NOT_FOUND,
                    }),
                ],
            };
        }

        // When a policy is filtered out via include/exclude, treat it as a
        // neutral pass — do NOT apply `invert`. Inversion only makes sense
        // for an actual evaluation outcome; skipping a policy because it's
        // outside the current context's scope is not an outcome.
        if (
            ctx.exclude &&
            ctx.exclude.length > 0 &&
            ctx.exclude.includes(policy.type)
        ) {
            return { success: true };
        }

        if (
            ctx.include &&
            ctx.include.length > 0 &&
            !ctx.include.includes(policy.type)
        ) {
            return { success: true };
        }

        const issues : PolicyIssue[] = [];

        const evaluator = this.evaluators[policy.type];

        if (!evaluator) {
            issues.push(defineIssueItem({
                path: [policy.type],
                message: `The policy ${policy.type} can not be handled by any evaluator.`,
                code: ErrorCode.POLICY_EVALUATOR_NOT_FOUND,
            }));

            return {
                success: false,
                unevaluable: true,
                issues,
            };
        }

        // Data-availability gate: a policy whose declared data requirements are not
        // satisfied yet is PENDING — not true, not false. Like the include/exclude
        // neutral-pass, `invert` is never applied here (the evaluator is not invoked
        // at all): unknown stays unknown under negation. Wrapped in the same try as
        // the evaluation itself so a throwing `requires()` fails closed (structured
        // deny) instead of rejecting out of `evaluate()`.
        try {
            if (evaluator.requires) {
                const missing = evaluator.requires(policy)
                    .filter((key) => !ctx.data || !ctx.data.has(key));

                if (missing.length > 0) {
                    const result : PolicyEvaluationResult = {
                        success: false,
                        pending: true,
                        issues: [
                            definePolicyIssueItem({
                                code: PolicyIssueCode.DATA_MISSING,
                                message: `The data propert${missing.length > 1 ? 'ies' : 'y'} ${missing.join(', ')} ${missing.length > 1 ? 'are' : 'is'} missing`,
                                path: ctx.path,
                            }),
                        ],
                    };

                    // Condition form of the pending leaf (WHERE pushdown), on request only.
                    // A throwing / null toCondition simply leaves the result condition-less —
                    // the consumer falls back to a per-row post-check (fail-safe).
                    if (ctx.withConditions && evaluator.toCondition) {
                        try {
                            const condition = await evaluator.toCondition(policy, ctx);

                            // The engine lowers this leaf itself, so it knows the
                            // condition is total on rows: where it does not hold,
                            // the leaf fails.
                            if (condition) {
                                result.condition = condition;
                                result.failCondition = not(condition);
                            }
                        } catch {
                            // not expressible — stays a post-check
                        }
                    }

                    return result;
                }
            }

            const result = await evaluator.evaluate(policy, {
                ...ctx,
                evaluators: {
                    ...this.evaluators,
                    ...(ctx.evaluators || {}),
                },
            });

            // A result that could not be evaluated never pends and carries
            // no condition, whatever a custom evaluator reports alongside it:
            // the pre-gate permits `pending` and `compile` admits a condition.
            if (result.unevaluable) {
                return {
                    success: false,
                    unevaluable: true,
                    ...(result.issues ? { issues: result.issues } : {}),
                };
            }

            // A result an evaluator returned is taken as stated: a side without a
            // condition is unknown, and the engine never guesses it. It only drops
            // what contradicts the rest: nothing a pending result carries survives
            // once it settled, and a side that can not be reached has no condition.
            if (result.reachable || result.condition || result.failCondition) {
                const normalized : PolicyEvaluationResult = { ...result };

                if (!normalized.pending) {
                    delete normalized.reachable;
                    delete normalized.condition;
                    delete normalized.failCondition;
                } else if (normalized.reachable === 'fail') {
                    delete normalized.condition;
                } else if (normalized.reachable === 'pass') {
                    delete normalized.failCondition;
                }

                return normalized;
            }

            return result;
        } catch (e) {
            issues.push(defineIssueItem({
                path: [policy.type],
                message: `The ${policy.type} evaluator threw: ${readPolicyErrorMessage(e)}`,
                code: ErrorCode.POLICY_EVALUATOR_NOT_PROCESSABLE,
            }));

            return {
                success: false,
                unevaluable: true,
                issues,
            };
        }
    }
}
