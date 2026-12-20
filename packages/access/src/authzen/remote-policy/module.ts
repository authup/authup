/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { serialize } from '@rapiq/core';
import { isClientError } from 'hapic';
import { LRUCache } from 'lru-cache';
import { AuthZENHTTPClient } from '../client.ts';
import { buildAuthZENEvaluationRequest } from '../request.ts';
import type { IAuthZENClient } from '../types.ts';
import { BuiltInPolicyType } from '../../policy/built-in/constants.ts';
import type { IPolicyEvaluator, PolicyEvaluationContext, PolicyEvaluationResult } from '../../policy/evaluation/index.ts';
import { maybeInvertPolicyOutcome } from '../../policy/evaluation/invert.ts';
import { PolicyIssueCode, definePolicyIssueItem } from '../../policy/evaluation/issue/index.ts';
import { definePolicyType } from '../../policy/type/index.ts';
import type { PolicyTypeDefinition } from '../../policy/type/index.ts';
import {
    REMOTE_POLICY_CACHE_SIZE,
    REMOTE_POLICY_CLIENT_CACHE_SIZE,
    REMOTE_POLICY_DECISION_LIFETIME_MIN,
    REMOTE_POLICY_OUTAGE_LIFETIME,
    REMOTE_POLICY_PROPERTIES_WITHHELD,
    REMOTE_POLICY_TIMEOUT_DEFAULT,
    REMOTE_POLICY_TYPE,
} from './constants.ts';
import type {
    RemotePolicy,
    RemotePolicyEndpoint,
    RemotePolicyTypeOptions,
} from './types.ts';
import { RemotePolicyValidator } from './validator.ts';

const GATEWAY_FAILURES = [502, 503, 504];

/**
 * Whether the decision point gave no answer of its own (a timeout, a network
 * failure, a gateway answering in its place), as opposed to refusing or
 * failing this one request.
 */
function isOutage(error: unknown) : boolean {
    return isClientError(error) &&
        (!error.response || GATEWAY_FAILURES.includes(error.response.status));
}

function buildWithheldProperties(options: RemotePolicyTypeOptions) : string[] {
    return [...REMOTE_POLICY_PROPERTIES_WITHHELD, ...options.withheldProperties ?? []];
}

/**
 * Asks an AuthZEN 1.0 policy decision point for the decision. A transport
 * error, a timeout, a status other than 200 or an answer without a boolean
 * `decision` is not evaluable (a deny), never thrown.
 */
export class RemotePolicyEvaluator implements IPolicyEvaluator {
    protected options: RemotePolicyTypeOptions;

    protected cache : LRUCache<string, boolean>;

    /**
     * The endpoints that did not answer, per subject: an identity whose
     * requests run into the timeout suspends the endpoint for itself only.
     */
    protected outages: LRUCache<string, true>;

    protected clients: LRUCache<string, IAuthZENClient>;

    protected withheld: Set<string>;

    constructor(options: RemotePolicyTypeOptions) {
        this.options = options;

        const cacheOptions = {
            max: REMOTE_POLICY_CACHE_SIZE,
            // read the clock on every access, so an injected clock decides expiry
            ttlResolution: 0,
            perf: { now: () => this.now() },
        };

        this.cache = new LRUCache<string, boolean>(cacheOptions);
        this.outages = new LRUCache<string, true>(cacheOptions);
        this.withheld = new Set(buildWithheldProperties(options));
        this.clients = new LRUCache<string, IAuthZENClient>({ max: REMOTE_POLICY_CLIENT_CACHE_SIZE });
    }

    protected now() : number {
        return this.options.now ? this.options.now() : Date.now();
    }

    requires(value: Record<string, any>) : string[] {
        const output = [BuiltInPolicyType.IDENTITY, BuiltInPolicyType.PERMISSION_BINDING] as string[];

        if (
            typeof value.resource === 'string' ||
            (Array.isArray(value.properties) && value.properties.length > 0)
        ) {
            output.push(BuiltInPolicyType.ATTRIBUTES);
        }

        if (Array.isArray(value.requires)) {
            output.push(...value.requires.filter((key): key is string => typeof key === 'string'));
        }

        return output;
    }

    async evaluate(value: Record<string, any>, ctx: PolicyEvaluationContext): Promise<PolicyEvaluationResult> {
        const policy = value as RemotePolicy;
        const endpoint = Object.hasOwn(this.options.endpoints, policy.endpoint) ?
            this.options.endpoints[policy.endpoint] :
            undefined;

        if (!endpoint) {
            return this.unevaluable(ctx, `The policy endpoint ${String(policy.endpoint)} is not configured.`);
        }

        const withheld = policy.properties?.find((name) => this.withheld.has(name));

        if (withheld) {
            return this.unevaluable(ctx, `The field ${withheld} is never sent to a decision point.`);
        }

        const request = buildAuthZENEvaluationRequest(ctx.data, {
            resource: policy.resource,
            properties: policy.properties,
        });

        if (!request) {
            return this.unevaluable(ctx, 'The identity or the permission of the evaluation is missing.');
        }

        const now = this.now();
        const ttl = endpoint.cacheTtl ?? 0;

        let key : string;
        let outageKey : string | undefined;
        let decision : boolean;

        try {
            key = `${policy.endpoint}\0${serialize(request)}`;

            const cached = this.cache.get(key);

            if (typeof cached === 'boolean') {
                const remaining = this.cache.getRemainingTTL(key);

                this.reportLifetime(ctx, now + (Number.isFinite(remaining) ? remaining : REMOTE_POLICY_DECISION_LIFETIME_MIN));

                return { success: maybeInvertPolicyOutcome(cached, policy.invert) };
            }

            outageKey = `${policy.endpoint}\0${serialize(request.subject)}`;

            if (this.outages.has(outageKey)) {
                return this.undecided(ctx, policy, now);
            }

            const client = this.getClient(endpoint, policy.endpoint);
            const answer = await client.evaluate(request, { signal: AbortSignal.timeout(endpoint.timeout ?? REMOTE_POLICY_TIMEOUT_DEFAULT) });

            decision = answer.decision;
        } catch (e) {
            if (outageKey && isOutage(e)) {
                this.outages.set(outageKey, true, { ttl: REMOTE_POLICY_OUTAGE_LIFETIME });
            }

            this.options.onError?.({ endpoint: policy.endpoint, error: e });

            return this.undecided(ctx, policy, now);
        }

        this.reportLifetime(ctx, now + Math.max(ttl, REMOTE_POLICY_DECISION_LIFETIME_MIN));

        if (ttl > 0) {
            this.cache.set(key, decision, { ttl });
        }

        return { success: maybeInvertPolicyOutcome(decision, policy.invert) };
    }

    protected getClient(endpoint: RemotePolicyEndpoint, name: string) : IAuthZENClient {
        let client = this.clients.get(name);

        if (!client) {
            client = this.createClient(endpoint, name);

            this.clients.set(name, client);
        }

        return client;
    }

    protected createClient(endpoint: RemotePolicyEndpoint, name: string) : IAuthZENClient {
        const {
            authorization,
            proxy,
            transport,
        } = this.options;

        return new AuthZENHTTPClient({
            url: endpoint.url,
            ...(typeof proxy !== 'undefined' ? { proxy } : {}),
            ...(transport ? { transport } : {}),
            ...(authorization ?
                {
                    authorization: {
                        get: () => authorization.get(name),
                        ...(authorization.invalidate ? { invalidate: () => authorization.invalidate!(name) } : {}),
                    },
                } :
                {}),
        });
    }

    protected reportLifetime(ctx: PolicyEvaluationContext, until: number) {
        ctx.transitions?.report(new Date(until));
    }

    protected undecided(ctx: PolicyEvaluationContext, policy: RemotePolicy, now: number) : PolicyEvaluationResult {
        this.reportLifetime(ctx, now + REMOTE_POLICY_DECISION_LIFETIME_MIN);

        return this.unevaluable(ctx, `The policy endpoint ${policy.endpoint} gave no decision.`);
    }

    protected unevaluable(ctx: PolicyEvaluationContext, message: string) : PolicyEvaluationResult {
        return {
            success: false,
            unevaluable: true,
            issues: [
                definePolicyIssueItem({
                    code: PolicyIssueCode.EVALUATION_DENIED,
                    message,
                    path: ctx.path,
                }),
            ],
        };
    }
}

/**
 * The `remote` policy type over the given endpoints. A policy names an
 * endpoint by key, so only the keys configured here can be written.
 */
export function createRemotePolicyType(options: RemotePolicyTypeOptions) : PolicyTypeDefinition {
    return definePolicyType({
        type: REMOTE_POLICY_TYPE,
        validator: new RemotePolicyValidator(Object.keys(options.endpoints), buildWithheldProperties(options)),
        evaluator: new RemotePolicyEvaluator(options),
        data: {
            [BuiltInPolicyType.IDENTITY]: { kind: 'identity' },
            [BuiltInPolicyType.PERMISSION_BINDING]: { kind: 'permissionBinding' },
            [BuiltInPolicyType.ATTRIBUTES]: { kind: 'record' },
        },
    });
}
