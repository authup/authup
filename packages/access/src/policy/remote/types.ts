/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { BasePolicy } from '../types.ts';

export type RemotePolicyEndpoint = {
    /**
     * The access evaluation endpoint of an AuthZEN 1.0 policy decision
     * point, e.g. `https://pdp.example/access/v1/evaluation`.
     */
    url: string,
    /**
     * Milliseconds to wait for a decision. Default 2000.
     */
    timeout?: number,
    /**
     * A bearer token the request carries.
     */
    token?: string,
    /**
     * Milliseconds a decision is reused for an identical request. Default 0
     * (off): AuthZEN leaves caching to the caller.
     */
    cacheTtl?: number,
};

export type RemotePolicy = BasePolicy & {
    /**
     * The key of a configured endpoint. A policy never holds a url, so that
     * writing one cannot make the server request an address of its choice.
     */
    endpoint: string,
    /**
     * The resource type the PDP is told about. When set, the record
     * (`attributes`) must be present before the PDP is asked.
     */
    resource?: string | null,
    /**
     * The fields of the record sent as resource properties. None by default:
     * the record may be a write payload carrying a secret.
     */
    properties?: string[] | null,
    /**
     * Further data keys that must be present before the PDP is asked; they
     * travel in the request's context.
     */
    requires?: string[] | null,
};

export type AuthZENEntity = {
    type: string,
    id: string,
    properties?: Record<string, unknown>,
};

export type AuthZENEvaluationRequest = {
    subject: AuthZENEntity,
    action: { name: string },
    resource: AuthZENEntity,
    context?: Record<string, unknown>,
};

export type RemotePolicyErrorContext = {
    endpoint: string,
    error: unknown,
};

export type RemotePolicyTypeOptions = {
    endpoints: Record<string, RemotePolicyEndpoint>,
    /**
     * Called when a decision could not be obtained; the policy then evaluates
     * as not evaluable (a deny).
     */
    onError?: (context: RemotePolicyErrorContext) => void,
    fetch?: typeof globalThis.fetch,
    now?: () => number,
};
