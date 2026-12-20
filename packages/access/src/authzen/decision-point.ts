/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { serialize } from '@rapiq/core';
import { LRUCache } from 'lru-cache';
import { BuiltInPolicyType } from '../policy/built-in/constants.ts';
import type { IPolicyDecisionPoint } from '../policy/evaluation/engine/types.ts';
import type { PolicyEvaluationContext, PolicyEvaluationResult } from '../policy/evaluation/index.ts';
import type { PolicyConfig } from '../policy/types.ts';
import {
    AUTHZEN_DECISION_POINT_CACHE_SIZE_DEFAULT,
    AUTHZEN_DECISION_POINT_LIFETIME_MIN,
    AUTHZEN_DECISION_POINT_TIMEOUT_DEFAULT,
    AUTHZEN_EVALUATIONS_MAX,
} from './constants.ts';
import { buildAuthZENEvaluationRequest } from './request.ts';
import type {
    AuthZENDecision,
    AuthZENEvaluationRequest,
    AuthZENPolicyDecisionPointOptions,
} from './types.ts';

type Queued = {
    request: AuthZENEvaluationRequest,
    resolve: (value: AuthZENDecision) => void,
    reject: (error: unknown) => void,
};

/**
 * A decision point asking an AuthZEN evaluation endpoint (authup's) for a
 * whole permission, with the data of the evaluation. It abstains when the
 * endpoint gives no decision (an error, a timeout, a missing answer), so the
 * engine moves on to the next decision point or keeps the local result.
 *
 * - A compilation answers pending without a condition, so the caller
 *   evaluates the permission per row, where it is asked.
 * - A pre-gate asks without the record, which authup answers with its own
 *   pre-gate; a full evaluation asks only with the record, since authup reads
 *   an evaluation without one as a pre-gate, which would widen.
 * - Requests issued in one turn of the event loop travel as batches of at
 *   most `AUTHZEN_EVALUATIONS_MAX` when the client has the batch form.
 */
export class AuthZENPolicyDecisionPoint implements IPolicyDecisionPoint {
    protected options: AuthZENPolicyDecisionPointOptions;

    protected cache: LRUCache<string, boolean>;

    protected inflight: Map<string, Promise<AuthZENDecision>>;

    protected queue: Queued[];

    protected timer: ReturnType<typeof setTimeout> | undefined;

    constructor(options: AuthZENPolicyDecisionPointOptions) {
        this.options = options;
        this.cache = new LRUCache<string, boolean>({
            max: options.cacheSize ?? AUTHZEN_DECISION_POINT_CACHE_SIZE_DEFAULT,
            ttlResolution: 0,
            perf: { now: () => this.now() },
        });
        this.inflight = new Map();
        this.queue = [];
    }

    protected now() : number {
        return this.options.now ? this.options.now() : Date.now();
    }

    async decide(_policy: PolicyConfig, ctx: PolicyEvaluationContext) : Promise<PolicyEvaluationResult | undefined> {
        if (ctx.withConditions) {
            return { success: false, pending: true };
        }

        if (!ctx.preliminary && !ctx.data.has(BuiltInPolicyType.ATTRIBUTES)) {
            return undefined;
        }

        const request = buildAuthZENEvaluationRequest(ctx.data, { properties: true });

        if (!request) {
            return undefined;
        }

        const now = this.now();
        const key = serialize(request);
        const cached = this.cache.get(key);

        if (typeof cached === 'boolean') {
            const remaining = this.cache.getRemainingTTL(key);

            this.report(ctx, now + (Number.isFinite(remaining) ? remaining : AUTHZEN_DECISION_POINT_LIFETIME_MIN));

            return { success: cached };
        }

        let answer : AuthZENDecision;

        try {
            answer = await this.ask(key, request);
        } catch (e) {
            this.options.onError?.(e);
            this.report(ctx, now + AUTHZEN_DECISION_POINT_LIFETIME_MIN);

            return undefined;
        }

        const maxAge = typeof answer.maxAge === 'number' ? answer.maxAge * 1000 : Infinity;
        const ttl = Math.min(this.options.cacheTtl ?? 0, maxAge);

        this.report(ctx, now + Math.min(Math.max(ttl, AUTHZEN_DECISION_POINT_LIFETIME_MIN), maxAge));

        if (ttl > 0) {
            this.cache.set(key, answer.decision, { ttl });
        }

        return { success: answer.decision };
    }

    protected ask(key: string, request: AuthZENEvaluationRequest) : Promise<AuthZENDecision> {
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
        const signal = AbortSignal.timeout(this.options.timeout ?? AUTHZEN_DECISION_POINT_TIMEOUT_DEFAULT);

        if (queued.length > 1 && client.evaluateMany) {
            const { evaluateMany } = client;

            // authup refuses a batch beyond its bound, so a larger one travels in parts
            for (let i = 0; i < queued.length; i += AUTHZEN_EVALUATIONS_MAX) {
                const chunk = queued.slice(i, i + AUTHZEN_EVALUATIONS_MAX);

                evaluateMany.call(client, { evaluations: chunk.map((entry) => entry.request) }, { signal })
                    .then((answers) => {
                        chunk.forEach((entry, index) => {
                            const answer = answers[index];

                            if (answer) {
                                entry.resolve(answer);
                            } else {
                                entry.reject(new Error('The policy decision point answered fewer evaluations than asked.'));
                            }
                        });
                    })
                    .catch((e) => chunk.forEach((entry) => entry.reject(e)));
            }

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
