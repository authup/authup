/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ITransport, ProxyOptions } from 'hapic';
import type { BasePolicy } from '../../policy/types.ts';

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
     * Milliseconds a decision is reused for an identical request. Default 0
     * (off): AuthZEN leaves caching to the caller.
     */
    cacheTtl?: number,
};

export type RemotePolicy = BasePolicy<string, Record<never, never>> & {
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

export type RemotePolicyErrorContext = {
    endpoint: string,
    error: unknown,
};

/**
 * Supplies the `Authorization` header of the requests to an endpoint, so a
 * host can hand out a token it renews (e.g. one an OAuth2 grant mints).
 */
export type RemotePolicyAuthorization = {
    /**
     * The header value for a request to the endpoint, or undefined to send
     * none.
     */
    get(endpoint: string): Promise<string | undefined> | string | undefined,
    /**
     * Called once when the endpoint answered 401: the value given is stale.
     * The request is then sent once more with a new value.
     */
    invalidate?(endpoint: string): void,
};

export type RemotePolicyOptions = {
    endpoints: Record<string, RemotePolicyEndpoint>,
    authorization?: RemotePolicyAuthorization,
    /**
     * Record fields a policy may not list in `properties`, besides the
     * credential fields no host sends (`REMOTE_POLICY_PROPERTIES_WITHHELD`):
     * those the host withholds from its own reads. A write naming one is
     * refused, a stored policy naming one is not evaluable (a deny).
     */
    withheldProperties?: string[],
    /**
     * Called when a decision could not be obtained; the policy then evaluates
     * as not evaluable (a deny).
     */
    onError?: (context: RemotePolicyErrorContext) => void,
    /**
     * The proxy the default client dials through. Default: the one the
     * environment names (`HTTPS_PROXY`, `HTTP_PROXY`); `false` dials directly.
     */
    proxy?: ProxyOptions | boolean,
    /**
     * The transport the default client dispatches through. Default: hapic's
     * fetch transport.
     */
    transport?: ITransport,
    now?: () => number,
};
