/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { serialize } from '@rapiq/core';
import { LRUCache } from 'lru-cache';
import { AuthZENHTTPClient } from '../../authzen/client.ts';
import { buildAuthZENEvaluationRequest } from '../../authzen/request.ts';
import type { AuthZENAuthorization, IAuthZENClient } from '../../authzen/types.ts';
import { BuiltInPolicyType } from '../built-in/constants.ts';
import type { IPolicyEvaluator, PolicyEvaluationContext, PolicyEvaluationResult } from '../evaluation/index.ts';
import { maybeInvertPolicyOutcome } from '../helpers/index.ts';
import { PolicyIssueCode, definePolicyIssueItem } from '../issue/index.ts';
import { definePolicyType } from '../type/index.ts';
import type { PolicyTypeDefinition } from '../type/index.ts';
import {
    REMOTE_POLICY_CACHE_SIZE,
    REMOTE_POLICY_CLIENT_CACHE_SIZE,
    REMOTE_POLICY_DECISION_LIFETIME_MIN,
    REMOTE_POLICY_SECRETS,
    REMOTE_POLICY_TIMEOUT_DEFAULT,
    REMOTE_POLICY_TYPE,
} from './constants.ts';
import { isRemotePolicyOriginAllowed } from './origin.ts';
import type {
    RemotePolicy,
    RemotePolicyTypeOptions,
} from './types.ts';
import { RemotePolicyValidator } from './validator.ts';

/**
 * Policies asking the same endpoint with the same credentials share one
 * client and one decision cache.
 */
function buildClientKey(policy: RemotePolicy) : string {
    return JSON.stringify([
        policy.url,
        policy.token ?? null,
        policy.tokenUrl ?? null,
        policy.clientId ?? null,
        policy.clientSecret ?? null,
        policy.scope ?? null,
    ]);
}

/**
 * Asks an AuthZEN 1.0 policy decision point for the decision. A transport
 * error, a timeout, a status other than 200 or an answer without a boolean
 * `decision` is not evaluable (a deny), never thrown.
 */
export class RemotePolicyEvaluator implements IPolicyEvaluator {
    protected options: RemotePolicyTypeOptions;

    protected cache : LRUCache<string, boolean>;

    protected clients: LRUCache<string, IAuthZENClient>;

    constructor(options: RemotePolicyTypeOptions) {
        this.options = options;
        this.cache = new LRUCache<string, boolean>({
            max: REMOTE_POLICY_CACHE_SIZE,
            // read the clock on every access, so an injected clock decides expiry
            ttlResolution: 0,
            perf: { now: () => this.now() },
        });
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

        if (
            typeof policy.url !== 'string' ||
            !isRemotePolicyOriginAllowed(policy.url, this.options.origins) ||
            (typeof policy.tokenUrl === 'string' && !isRemotePolicyOriginAllowed(policy.tokenUrl, this.options.origins))
        ) {
            return this.unevaluable(ctx, 'The policy endpoint is not allowed.');
        }

        const request = buildAuthZENEvaluationRequest(ctx.data, {
            resource: policy.resource,
            properties: policy.properties,
        });

        if (!request) {
            return this.unevaluable(ctx, 'The identity or the permission of the evaluation is missing.');
        }

        const now = this.now();
        const ttl = policy.cacheTtl ?? 0;
        const clientKey = buildClientKey(policy);

        let key : string;
        let decision : boolean;

        try {
            key = `${clientKey}\0${serialize(request)}`;

            const cached = this.cache.get(key);

            if (typeof cached === 'boolean') {
                const remaining = this.cache.getRemainingTTL(key);

                this.reportLifetime(ctx, now + (Number.isFinite(remaining) ? remaining : REMOTE_POLICY_DECISION_LIFETIME_MIN));

                return { success: maybeInvertPolicyOutcome(cached, policy.invert) };
            }

            const answer = await this.getClient(policy, clientKey)
                .evaluate(request, { signal: AbortSignal.timeout(policy.timeout ?? REMOTE_POLICY_TIMEOUT_DEFAULT) });

            decision = answer.decision;
        } catch (e) {
            this.options.onError?.({ url: policy.url, error: e });
            this.reportLifetime(ctx, now + REMOTE_POLICY_DECISION_LIFETIME_MIN);

            return this.unevaluable(ctx, 'The policy endpoint gave no decision.');
        }

        this.reportLifetime(ctx, now + Math.max(ttl, REMOTE_POLICY_DECISION_LIFETIME_MIN));

        if (ttl > 0) {
            this.cache.set(key, decision, { ttl });
        }

        return { success: maybeInvertPolicyOutcome(decision, policy.invert) };
    }

    protected getClient(policy: RemotePolicy, key: string) : IAuthZENClient {
        let client = this.clients.get(key);

        if (!client) {
            client = this.options.clientFactory ?
                this.options.clientFactory(policy) :
                this.createClient(policy);

            this.clients.set(key, client);
        }

        return client;
    }

    protected createClient(policy: RemotePolicy) : IAuthZENClient {
        const {
            authorization,
            proxy,
            transport,
        } = this.options;

        let header : AuthZENAuthorization | undefined;

        if (authorization) {
            header = {
                get: () => authorization.get(policy),
                ...(authorization.invalidate ? { invalidate: () => authorization.invalidate!(policy) } : {}),
            };
        } else if (policy.token) {
            header = { get: () => `Bearer ${policy.token}` };
        }

        return new AuthZENHTTPClient({
            url: policy.url,
            ...(typeof proxy !== 'undefined' ? { proxy } : {}),
            ...(transport ? { transport } : {}),
            ...(header ? { authorization: header } : {}),
        });
    }

    protected reportLifetime(ctx: PolicyEvaluationContext, until: number) {
        ctx.transitions?.report(new Date(until));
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
 * The `remote` policy type. A policy names the endpoint it asks; `origins`
 * bounds where it may point, on write and again on evaluation. `token` and
 * `clientSecret` are secrets: written, never projected.
 */
export function createRemotePolicyType(options: RemotePolicyTypeOptions = {}) : PolicyTypeDefinition {
    return definePolicyType({
        type: REMOTE_POLICY_TYPE,
        validator: new RemotePolicyValidator({ origins: options.origins }),
        evaluator: new RemotePolicyEvaluator(options),
        data: {
            [BuiltInPolicyType.IDENTITY]: { kind: 'identity' },
            [BuiltInPolicyType.PERMISSION_BINDING]: { kind: 'permissionBinding' },
            [BuiltInPolicyType.ATTRIBUTES]: { kind: 'record' },
        },
        secrets: [...REMOTE_POLICY_SECRETS],
    });
}
