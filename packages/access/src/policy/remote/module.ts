/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';
import { LRUCache } from 'lru-cache';
import { z } from 'zod';
import type { PermissionPolicyBinding } from '../../permission/types.ts';
import { BuiltInPolicyType } from '../built-in/constants.ts';
import type { IdentityPolicyData } from '../built-in/identity/types.ts';
import type { IPolicyEvaluator, PolicyEvaluationContext, PolicyEvaluationResult } from '../evaluation/index.ts';
import { maybeInvertPolicyOutcome } from '../helpers/index.ts';
import { PolicyIssueCode, definePolicyIssueItem } from '../issue/index.ts';
import { definePolicyType } from '../type/index.ts';
import type { PolicyTypeDefinition } from '../type/index.ts';
import {
    REMOTE_POLICY_CACHE_SIZE,
    REMOTE_POLICY_DECISION_LIFETIME_MIN,
    REMOTE_POLICY_TIMEOUT_DEFAULT,
    REMOTE_POLICY_TYPE,
} from './constants.ts';
import type {
    AuthZENEvaluationRequest,
    RemotePolicy,
    RemotePolicyTypeOptions,
} from './types.ts';

// the keys the request is built from; every other key travels as context
const OWN_KEYS = new Set<string>([
    BuiltInPolicyType.IDENTITY,
    BuiltInPolicyType.PERMISSION_BINDING,
    BuiltInPolicyType.ATTRIBUTES,
]);

/**
 * Asks an AuthZEN 1.0 policy decision point for the decision. A transport
 * error, a timeout, a status other than 200 or an answer without a boolean
 * `decision` is not evaluable (a deny), never thrown.
 */
export class RemotePolicyEvaluator implements IPolicyEvaluator {
    protected options: RemotePolicyTypeOptions;

    protected cache : LRUCache<string, boolean>;

    constructor(options: RemotePolicyTypeOptions) {
        this.options = options;
        this.cache = new LRUCache<string, boolean>({
            max: REMOTE_POLICY_CACHE_SIZE,
            // read the clock on every access, so an injected clock decides expiry
            ttlResolution: 0,
            perf: { now: () => this.now() },
        });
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

        const request = this.buildRequest(policy, ctx);

        if (!request) {
            return this.unevaluable(ctx, 'The identity or the permission of the evaluation is missing.');
        }

        const now = this.now();
        const ttl = endpoint.cacheTtl ?? 0;

        let key : string;
        let decision : boolean;

        try {
            key = `${policy.endpoint}\0${JSON.stringify(request)}`;

            const cached = this.cache.get(key);

            if (typeof cached === 'boolean') {
                const remaining = this.cache.getRemainingTTL(key);

                this.reportLifetime(ctx, now + (Number.isFinite(remaining) ? remaining : REMOTE_POLICY_DECISION_LIFETIME_MIN));

                return { success: maybeInvertPolicyOutcome(cached, policy.invert) };
            }

            decision = await this.request(policy.endpoint, endpoint, request);
        } catch (e) {
            this.options.onError?.({ endpoint: policy.endpoint, error: e });
            this.reportLifetime(ctx, now + REMOTE_POLICY_DECISION_LIFETIME_MIN);

            return this.unevaluable(ctx, `The policy endpoint ${policy.endpoint} gave no decision.`);
        }

        this.reportLifetime(ctx, now + Math.max(ttl, REMOTE_POLICY_DECISION_LIFETIME_MIN));

        if (ttl > 0) {
            this.cache.set(key, decision, { ttl });
        }

        return { success: maybeInvertPolicyOutcome(decision, policy.invert) };
    }

    protected buildRequest(policy: RemotePolicy, ctx: PolicyEvaluationContext) : AuthZENEvaluationRequest | undefined {
        const identity = ctx.data.get<IdentityPolicyData | null>(BuiltInPolicyType.IDENTITY);
        const binding = ctx.data.get<PermissionPolicyBinding | null>(BuiltInPolicyType.PERMISSION_BINDING);

        if (!isObject(identity) || !isObject(binding) || typeof binding.permission?.name !== 'string') {
            return undefined;
        }

        const record = ctx.data.has(BuiltInPolicyType.ATTRIBUTES) ?
            ctx.data.get<Record<string, unknown> | null>(BuiltInPolicyType.ATTRIBUTES) :
            null;

        const properties = Object.fromEntries(
            (policy.properties ?? [])
                .filter((name) => isObject(record) && Object.hasOwn(record, name))
                .map((name) => [name, (record as Record<string, unknown>)[name]]),
        );

        const context = Object.fromEntries(
            ctx.data.keys()
                .filter((key) => !OWN_KEYS.has(key))
                .map((key) => [key, ctx.data.get(key)]),
        );

        return {
            subject: {
                type: identity.type,
                id: identity.id,
                properties: {
                    realmId: identity.realmId ?? null,
                    clientId: identity.clientId ?? null,
                },
            },
            action: { name: binding.permission.name },
            resource: {
                type: policy.resource ?? 'record',
                id: isObject(record) && typeof record.id === 'string' ? record.id : '',
                ...(Object.keys(properties).length > 0 ? { properties } : {}),
            },
            ...(Object.keys(context).length > 0 ? { context } : {}),
        };
    }

    protected async request(
        name: string,
        endpoint: RemotePolicyTypeOptions['endpoints'][string],
        body: AuthZENEvaluationRequest,
    ) : Promise<boolean> {
        let response = await this.send(name, endpoint, body);

        if (response.status === 401 && this.options.authorization?.invalidate) {
            this.options.authorization.invalidate(name);

            response = await this.send(name, endpoint, body);
        }

        if (response.status !== 200) {
            throw new Error(`The policy decision point answered ${response.status}.`);
        }

        const payload : unknown = await response.json();

        if (!isObject(payload) || typeof payload.decision !== 'boolean') {
            throw new Error('The policy decision point answered without a boolean decision.');
        }

        return payload.decision;
    }

    protected async send(
        name: string,
        endpoint: RemotePolicyTypeOptions['endpoints'][string],
        body: AuthZENEvaluationRequest,
    ) : Promise<Response> {
        const fetcher = this.options.fetch ?? globalThis.fetch;
        const headers : Record<string, string> = {
            'content-type': 'application/json',
            accept: 'application/json',
        };

        const authorization = await this.options.authorization?.get(name);

        if (authorization) {
            headers.authorization = authorization;
        }

        return fetcher(endpoint.url, {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(endpoint.timeout ?? REMOTE_POLICY_TIMEOUT_DEFAULT),
            redirect: 'error',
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
 * The `remote` policy type over the given endpoints. A policy names an
 * endpoint by key, so only the keys configured here can be written.
 */
export function createRemotePolicyType(options: RemotePolicyTypeOptions) : PolicyTypeDefinition {
    const keys = Object.keys(options.endpoints);
    const endpoint = keys.length > 0 ?
        z.enum(keys as [string, ...string[]]) :
        z.never();

    return definePolicyType({
        type: REMOTE_POLICY_TYPE,
        options: z.object({
            endpoint: endpoint.describe('The configured policy decision point to ask.'),
            resource: z.string().trim().min(1).max(64).optional()
                .describe('The resource type the decision point is told about; the record is then required.'),
            properties: z.array(z.string().min(1).max(128)).max(64).optional()
                .describe('Fields of the record sent as resource properties.'),
            requires: z.array(z.string().min(1).max(64)).max(32).optional()
                .describe('Further data keys that must be present; they travel as context.'),
        }),
        evaluator: new RemotePolicyEvaluator(options),
        data: {
            [BuiltInPolicyType.IDENTITY]: { kind: 'identity' },
            [BuiltInPolicyType.PERMISSION_BINDING]: { kind: 'permissionBinding' },
            [BuiltInPolicyType.ATTRIBUTES]: { kind: 'record' },
        },
    });
}
