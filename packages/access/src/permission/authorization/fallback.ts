/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { serialize } from '@rapiq/core';
import type { Issue } from '@ebec/core';
import { ErrorCode } from '@authup/errors';
import { LRUCache } from 'lru-cache';
import { buildAuthZENEvaluationRequest } from '../../authzen/request.ts';
import type { AuthZENDecision, AuthZENEvaluationRequest } from '../../authzen/types.ts';
import type {
    BasePolicy,
    IPolicyEngine,
    PolicyEvaluationContext,
    PolicyEvaluationResult,
} from '../../policy/index.ts';
import { BuiltInPolicyType, PolicyError, PolicyIssueCode } from '../../policy/index.ts';
import type { AuthorizationEvaluatorFallback } from './types.ts';

export const AUTHORIZATION_FALLBACK_TIMEOUT_DEFAULT = 2_000;

export const AUTHORIZATION_FALLBACK_CACHE_SIZE_DEFAULT = 1_000;

/**
 * The shortest time (ms) an answer built from a forwarded decision is
 * reported current for, and the time after which one built from a failed
 * forward is retried, as for a `remote` policy.
 */
export const AUTHORIZATION_FALLBACK_LIFETIME_MIN = 60_000;

const WITHHELD_CODES = new Set<string>([
    ErrorCode.POLICY_EVALUATOR_NOT_FOUND,
    PolicyIssueCode.EVALUATOR_NOT_FOUND,
]);

/**
 * Whether a node without an evaluator is among the reasons: a node the
 * catalog withheld, or a type this process does not register.
 */
function hasWithheldNode(issues: Issue[] | undefined) : boolean {
    if (!issues) {
        return false;
    }

    return issues.some((issue) => (typeof issue.code === 'string' && WITHHELD_CODES.has(issue.code)) ||
        ('issues' in issue && Array.isArray(issue.issues) && hasWithheldNode(issue.issues as Issue[])));
}

type Queued = {
    request: AuthZENEvaluationRequest,
    resolve: (value: AuthZENDecision) => void,
    reject: (error: unknown) => void,
};

/**
 * The engine of an authorization evaluator with a fallback: a permission whose
 * local evaluation is not evaluable because a node has no evaluator is asked
 * of authup's AuthZEN endpoint instead, with the same data, and its decision
 * is the answer. Anything the local engine settles, a false included, stays
 * local. A failed or timed-out forward stays not evaluable (a deny).
 *
 * Only the top-level evaluation of a permission reaches this engine (nested
 * nodes are evaluated through the evaluator map), so what is forwarded is
 * always a whole permission.
 *
 * - A compilation answers the permission pending without a condition, so the
 *   caller evaluates it per row, where it is forwarded.
 * - A pre-gate forwards without the record, which authup answers with its own
 *   pre-gate; a full evaluation forwards only with the record, since authup
 *   reads an evaluation without one as a pre-gate, which would widen.
 * - Forwards issued in one turn of the event loop travel as one batch when
 *   the client has the batch form.
 */
export class AuthorizationFallbackPolicyEngine implements IPolicyEngine {
    protected engine: IPolicyEngine;

    protected options: AuthorizationEvaluatorFallback;

    protected cache: LRUCache<string, boolean>;

    protected inflight: Map<string, Promise<AuthZENDecision>>;

    protected queue: Queued[];

    protected timer: ReturnType<typeof setTimeout> | undefined;

    constructor(engine: IPolicyEngine, options: AuthorizationEvaluatorFallback) {
        this.engine = engine;
        this.options = options;
        this.cache = new LRUCache<string, boolean>({
            max: options.cacheSize ?? AUTHORIZATION_FALLBACK_CACHE_SIZE_DEFAULT,
            ttlResolution: 0,
            perf: { now: () => this.now() },
        });
        this.inflight = new Map();
        this.queue = [];
    }

    protected now() : number {
        return this.options.now ? this.options.now() : Date.now();
    }

    async evaluate(policy: BasePolicy, ctx: PolicyEvaluationContext) : Promise<PolicyEvaluationResult> {
        const result = await this.engine.evaluate(policy, ctx);

        if (!result.unevaluable || !hasWithheldNode(result.issues)) {
            return result;
        }

        if (ctx.withConditions) {
            return {
                success: false,
                pending: true,
                ...(result.issues ? { issues: result.issues } : {}),
            };
        }

        if (!ctx.preliminary && !ctx.data.has(BuiltInPolicyType.ATTRIBUTES)) {
            return result;
        }

        const request = buildAuthZENEvaluationRequest(ctx.data, { properties: true });

        if (!request) {
            return result;
        }

        const now = this.now();
        const key = serialize(request);
        const cached = this.cache.get(key);

        if (typeof cached === 'boolean') {
            const remaining = this.cache.getRemainingTTL(key);

            this.report(ctx, now + (Number.isFinite(remaining) ? remaining : AUTHORIZATION_FALLBACK_LIFETIME_MIN));

            return { success: cached };
        }

        let answer : AuthZENDecision;

        try {
            answer = await this.decide(key, request);
        } catch (e) {
            this.options.onError?.(e);
            this.report(ctx, now + AUTHORIZATION_FALLBACK_LIFETIME_MIN);

            return result;
        }

        const maxAge = typeof answer.maxAge === 'number' ? answer.maxAge * 1000 : Infinity;
        const ttl = Math.min(this.options.cacheTtl ?? 0, maxAge);

        this.report(ctx, now + Math.min(Math.max(ttl, AUTHORIZATION_FALLBACK_LIFETIME_MIN), maxAge));

        if (ttl > 0) {
            this.cache.set(key, answer.decision, { ttl });
        }

        return { success: answer.decision };
    }

    async evaluateOrFail(policy: BasePolicy, ctx: PolicyEvaluationContext) : Promise<void> {
        const outcome = await this.evaluate(policy, ctx);

        if (!outcome.success) {
            throw new PolicyError(`The policy ${policy.type} evaluation failed.`, undefined, outcome.issues);
        }
    }

    protected decide(key: string, request: AuthZENEvaluationRequest) : Promise<AuthZENDecision> {
        let promise = this.inflight.get(key);

        if (!promise) {
            promise = new Promise<AuthZENDecision>((resolve, reject) => {
                this.queue.push({
                    request,
                    resolve,
                    reject,
                });
            });

            promise
                .finally(() => this.inflight.delete(key))
                .catch(() => undefined);

            this.inflight.set(key, promise);

            if (!this.timer) {
                this.timer = setTimeout(() => this.flush(), 0);
            }
        }

        return promise;
    }

    protected flush() {
        this.timer = undefined;

        const queued = this.queue;

        this.queue = [];

        const { client } = this.options;
        const signal = AbortSignal.timeout(this.options.timeout ?? AUTHORIZATION_FALLBACK_TIMEOUT_DEFAULT);

        if (queued.length > 1 && client.evaluateMany) {
            client.evaluateMany({ evaluations: queued.map((entry) => entry.request) }, { signal })
                .then((answers) => {
                    queued.forEach((entry, index) => {
                        const answer = answers[index];

                        if (answer) {
                            entry.resolve(answer);
                        } else {
                            entry.reject(new Error('The policy decision point answered fewer evaluations than asked.'));
                        }
                    });
                })
                .catch((e) => queued.forEach((entry) => entry.reject(e)));

            return;
        }

        for (const entry of queued) {
            client.evaluate(entry.request, { signal })
                .then(entry.resolve, entry.reject);
        }
    }

    protected report(ctx: PolicyEvaluationContext, until: number) {
        ctx.transitions?.report(new Date(until));
    }
}
