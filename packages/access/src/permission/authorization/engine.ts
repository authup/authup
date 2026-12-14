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
import { AUTHZEN_EVALUATIONS_MAX } from '../../authzen/constants.ts';
import { buildAuthZENEvaluationRequest } from '../../authzen/request.ts';
import type { AuthZENDecision, AuthZENEvaluationRequest } from '../../authzen/types.ts';
import type {
    BasePolicy,
    IPolicyEngine,
    PolicyEvaluationContext,
    PolicyEvaluationResult,
} from '../../policy/index.ts';
import { BuiltInPolicyType, PolicyError, PolicyIssueCode } from '../../policy/index.ts';
import type { AuthorizationPolicyEngineOptions, AuthorizationServer } from './types.ts';

export const AUTHORIZATION_SERVER_TIMEOUT_DEFAULT = 2_000;

export const AUTHORIZATION_SERVER_CACHE_SIZE_DEFAULT = 1_000;

/**
 * The shortest time (ms) an answer built from a forwarded decision is
 * reported current for, and the time after which one built from a failed
 * forward is retried, as for a `remote` policy.
 */
export const AUTHORIZATION_SERVER_LIFETIME_MIN = 60_000;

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

type Answer = {
    decision: AuthZENDecision,
    server: AuthorizationServer,
};

type Queued = {
    request: AuthZENEvaluationRequest,
    resolve: (value: Answer) => void,
    reject: (error: unknown) => void,
};

/**
 * The engine of an authorization evaluator with servers: a permission whose
 * local evaluation is not evaluable because a node has no evaluator is asked
 * of authup's AuthZEN endpoint instead, with the same data, and its decision
 * is the answer. Anything the local engine settles, a false included, stays
 * local. The servers are asked in order: the next only for what the one
 * before gave no decision for (an error, a timeout, a missing answer). When
 * none decides, the permission stays not evaluable (a deny).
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
export class AuthorizationPolicyEngine implements IPolicyEngine {
    protected engine: IPolicyEngine;

    protected options: AuthorizationPolicyEngineOptions;

    protected cache: LRUCache<string, boolean>;

    protected inflight: Map<string, Promise<Answer>>;

    protected queue: Queued[];

    protected timer: ReturnType<typeof setTimeout> | undefined;

    constructor(engine: IPolicyEngine, options: AuthorizationPolicyEngineOptions) {
        this.engine = engine;
        this.options = options;
        this.cache = new LRUCache<string, boolean>({
            max: options.cacheSize ?? AUTHORIZATION_SERVER_CACHE_SIZE_DEFAULT,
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
        const forwardable = hasWithheldNode(result.issues);

        // A compilation short of a pass that a withheld node took part in is
        // decided per row: a condition (e.g. own realm reach) may already have
        // folded the node into a fail the forward could turn into a pass.
        if (ctx.withConditions) {
            if (!forwardable || result.success) {
                return result;
            }

            return {
                success: false,
                pending: true,
                ...(result.issues ? { issues: result.issues } : {}),
            };
        }

        if (!forwardable || !result.unevaluable) {
            return result;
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

            this.report(ctx, now + (Number.isFinite(remaining) ? remaining : AUTHORIZATION_SERVER_LIFETIME_MIN));

            return { success: cached };
        }

        let answer : AuthZENDecision;
        let server : AuthorizationServer;

        try {
            ({ decision: answer, server } = await this.decide(key, request));
        } catch {
            this.report(ctx, now + AUTHORIZATION_SERVER_LIFETIME_MIN);

            return result;
        }

        const maxAge = typeof answer.maxAge === 'number' ? answer.maxAge * 1000 : Infinity;
        const ttl = Math.min(server.cacheTtl ?? 0, maxAge);

        this.report(ctx, now + Math.min(Math.max(ttl, AUTHORIZATION_SERVER_LIFETIME_MIN), maxAge));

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

    protected decide(key: string, request: AuthZENEvaluationRequest) : Promise<Answer> {
        let promise = this.inflight.get(key);

        if (!promise) {
            promise = new Promise<Answer>((resolve, reject) => {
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

        this.ask(queued, 0);
    }

    /**
     * Ask the server at the index; what it gives no decision for goes on to
     * the next one, and past the last is rejected with the last error.
     */
    protected ask(queued: Queued[], index: number) {
        const server = this.options.servers[index];

        if (!server) {
            const error = new Error('No authorization server gave a decision.');

            queued.forEach((entry) => entry.reject(error));

            return;
        }

        const fail = (entries: Queued[], error: unknown) => {
            server.onError?.(error);

            if (index + 1 < this.options.servers.length) {
                this.ask(entries, index + 1);
            } else {
                entries.forEach((entry) => entry.reject(error));
            }
        };

        const { client } = server;
        const signal = AbortSignal.timeout(server.timeout ?? AUTHORIZATION_SERVER_TIMEOUT_DEFAULT);

        if (queued.length > 1 && client.evaluateMany) {
            const { evaluateMany } = client;

            // authup refuses a batch beyond its bound, so a larger one travels in parts
            for (let i = 0; i < queued.length; i += AUTHZEN_EVALUATIONS_MAX) {
                const chunk = queued.slice(i, i + AUTHZEN_EVALUATIONS_MAX);

                evaluateMany.call(client, { evaluations: chunk.map((entry) => entry.request) }, { signal })
                    .then((answers) => {
                        const missing : Queued[] = [];

                        chunk.forEach((entry, index) => {
                            const answer = answers[index];

                            if (answer) {
                                entry.resolve({ decision: answer, server });
                            } else {
                                missing.push(entry);
                            }
                        });

                        if (missing.length > 0) {
                            fail(missing, new Error('The policy decision point answered fewer evaluations than asked.'));
                        }
                    })
                    .catch((e) => fail(chunk, e));
            }

            return;
        }

        for (const entry of queued) {
            client.evaluate(entry.request, { signal })
                .then((decision) => entry.resolve({ decision, server }), (e) => fail([entry], e));
        }
    }

    protected report(ctx: PolicyEvaluationContext, until: number) {
        ctx.transitions?.report(new Date(until));
    }
}
