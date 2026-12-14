/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ITransport, ProxyOptions } from 'hapic';
import type { AuthZENEvaluationsSemantic } from './constants.ts';

/**
 * A subject or resource of an AuthZEN 1.0 request.
 */
export type AuthZENEntity = {
    type: string,
    id: string,
    properties?: Record<string, unknown>,
};

export type AuthZENAction = {
    name: string,
    properties?: Record<string, unknown>,
};

export type AuthZENEvaluationRequest = {
    subject: AuthZENEntity,
    action: AuthZENAction,
    resource: AuthZENEntity,
    context?: Record<string, unknown>,
};

export type AuthZENEvaluationResponse = {
    decision: boolean,
    context?: Record<string, unknown>,
};


/**
 * The batch form: the top-level members are the defaults each entry of
 * `evaluations` overrides key by key.
 */
export type AuthZENEvaluationsRequest = {
    subject?: AuthZENEntity,
    action?: AuthZENAction,
    resource?: AuthZENEntity,
    context?: Record<string, unknown>,
    options?: {
        evaluations_semantic?: `${AuthZENEvaluationsSemantic}`,
        [key: string]: unknown,
    },
    evaluations?: Partial<AuthZENEvaluationRequest>[],
};

/**
 * An evaluations request carrying at least one evaluation, which the spec
 * answers in the batch form.
 */
export type AuthZENEvaluationsBatchRequest = AuthZENEvaluationsRequest & {
    evaluations: [Partial<AuthZENEvaluationRequest>, ...Partial<AuthZENEvaluationRequest>[]],
};

export type AuthZENEvaluationsResponse = {
    evaluations: AuthZENEvaluationResponse[],
};

/**
 * The metadata a policy decision point publishes at
 * `/.well-known/authzen-configuration`.
 */
export type AuthZENConfiguration = {
    policy_decision_point: string,
    access_evaluation_endpoint: string,
    access_evaluations_endpoint?: string,
    [key: string]: unknown,
};

/**
 * A decision together with how long it holds: `maxAge` seconds, read off the
 * answer's `Cache-Control: max-age` when the decision point sent one.
 */
export type AuthZENDecision = {
    decision: boolean,
    maxAge?: number,
};

export type AuthZENRequestOptions = {
    signal?: AbortSignal,
};

/**
 * The client side of an AuthZEN decision point. Anything that is not a
 * boolean decision (a transport error, a timeout, a status other than 200)
 * rejects; the caller decides what a rejection means.
 */
export interface IAuthZENClient {
    evaluate(request: AuthZENEvaluationRequest, options?: AuthZENRequestOptions): Promise<AuthZENDecision>;

    /**
     * The batch endpoint, answered in request order. Optional: without it a
     * caller asks once per request.
     */
    evaluateMany?(request: AuthZENEvaluationsRequest, options?: AuthZENRequestOptions): Promise<AuthZENDecision[]>;
}

/**
 * Supplies the `Authorization` header of the requests to a decision point,
 * so a host can hand out a token it renews.
 */
export type AuthZENAuthorization = {
    /**
     * The header value, or undefined to send none.
     */
    get(): Promise<string | undefined> | string | undefined,
    /**
     * Called once when the decision point answered 401: the value given is
     * stale. The request is then sent once more with a new value.
     */
    invalidate?(): void,
};

export type AuthZENHTTPClientOptions = {
    /**
     * The access evaluation endpoint, e.g. `https://pdp.example/access/v1/evaluation`.
     */
    url: string,
    /**
     * The access evaluations (batch) endpoint. Without it the client has no
     * batch form.
     */
    batchUrl?: string,
    authorization?: AuthZENAuthorization,
    /**
     * The proxy the requests go through. Default: the one the environment
     * names (`HTTPS_PROXY`, `HTTP_PROXY`); `false` dials directly.
     */
    proxy?: ProxyOptions | boolean,
    /**
     * The transport the requests are dispatched through. Default: hapic's
     * fetch transport.
     */
    transport?: ITransport,
};

export type AuthZENPolicyDecisionPointOptions = {
    /**
     * The client of the evaluation endpoint, e.g. the one
     * `createAuthZENClient` of `@authup/core-http-kit` builds with client
     * credentials it mints and renews.
     */
    client: IAuthZENClient,
    /**
     * Milliseconds to wait for a decision. Default 2000; a timeout abstains.
     */
    timeout?: number,
    /**
     * Milliseconds a decision is reused for an identical request, capped by
     * the answer's own `max-age`. Default 0 (off).
     */
    cacheTtl?: number,
    /**
     * How many decisions the cache holds at most. Default 1000.
     */
    cacheSize?: number,
    /**
     * Called when the endpoint gave no decision.
     */
    onError?: (error: unknown) => void,
    now?: () => number,
};
