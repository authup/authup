/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { deserialize, serialize } from '@rapiq/core';
import { Client, isClientErrorWithStatusCode } from 'hapic';
import type { Response } from 'hapic';
import { isObject } from '@authup/kit';
import type {
    AuthZENDecision,
    AuthZENEvaluationRequest,
    AuthZENEvaluationsRequest,
    AuthZENHTTPClientOptions,
    AuthZENRequestOptions,
    IAuthZENClient,
} from './types.ts';

/**
 * The seconds of a `Cache-Control: max-age` directive, or undefined.
 */
export function readAuthZENMaxAge(value: string | null | undefined) : number | undefined {
    if (!value) {
        return undefined;
    }

    const match = value.match(/(?:^|,)\s*max-age\s*=\s*"?(\d+)"?\s*(?:,|$)/i);

    if (!match) {
        return undefined;
    }

    return Number.parseInt(match[1]!, 10);
}

/**
 * The decision of an answer to an AuthZEN evaluation, holding for `maxAge`
 * seconds when given. Throws when the answer carries no boolean decision.
 */
export function parseAuthZENDecision(payload: unknown, maxAge?: number) : AuthZENDecision {
    if (!isObject(payload) || typeof payload.decision !== 'boolean') {
        throw new Error('The policy decision point answered without a boolean decision.');
    }

    return {
        decision: payload.decision,
        ...(typeof maxAge === 'number' ? { maxAge } : {}),
    };
}

/**
 * An AuthZEN 1.0 client over hapic, which dials through the proxy the
 * environment names (`HTTPS_PROXY`, `HTTP_PROXY`) unless told otherwise.
 * A redirect is refused, so the configured url is the only address asked.
 */
export class AuthZENHTTPClient implements IAuthZENClient {
    protected options: AuthZENHTTPClientOptions;

    protected client: Client;

    evaluateMany?: IAuthZENClient['evaluateMany'];

    constructor(options: AuthZENHTTPClientOptions) {
        this.options = options;
        this.client = new Client({
            ...(options.transport ? { transport: options.transport } : {}),
            ...(typeof options.proxy !== 'undefined' ? { proxy: options.proxy } : {}),
            redirect: 'error',
        });

        if (options.batchUrl) {
            this.evaluateMany = this.requestMany;
        }
    }

    async evaluate(request: AuthZENEvaluationRequest, options: AuthZENRequestOptions = {}) : Promise<AuthZENDecision> {
        const { payload, maxAge } = await this.request(this.options.url, request, options);

        return parseAuthZENDecision(payload, maxAge);
    }

    protected async requestMany(
        request: AuthZENEvaluationsRequest,
        options: AuthZENRequestOptions = {},
    ) : Promise<AuthZENDecision[]> {
        const { payload, maxAge } = await this.request(this.options.batchUrl!, request, options);

        if (!isObject(payload) || !Array.isArray(payload.evaluations)) {
            throw new Error('The policy decision point answered without evaluations.');
        }

        return payload.evaluations.map((entry: unknown) => parseAuthZENDecision(entry, maxAge));
    }

    protected async request(
        url: string,
        body: unknown,
        options: AuthZENRequestOptions,
    ) : Promise<{ payload: unknown, maxAge?: number }> {
        let response : Response<string>;

        try {
            response = await this.send(url, body, options);
        } catch (e) {
            if (!this.options.authorization?.invalidate || !isClientErrorWithStatusCode(e, 401)) {
                throw e;
            }

            this.options.authorization.invalidate();

            response = await this.send(url, body, options);
        }

        if (response.status !== 200) {
            throw new Error(`The policy decision point answered ${response.status}.`);
        }

        return {
            payload: deserialize(response.data),
            maxAge: readAuthZENMaxAge(response.headers.get('cache-control')),
        };
    }

    protected async send(url: string, body: unknown, options: AuthZENRequestOptions) : Promise<Response<string>> {
        const headers : Record<string, string> = {
            'content-type': 'application/json',
            accept: 'application/json',
        };

        const authorization = await this.options.authorization?.get();

        if (authorization) {
            headers.authorization = authorization;
        }

        return this.client.post<string, 'text'>(url, serialize(body), {
            headers,
            responseType: 'text',
            ...(options.signal ? { signal: options.signal } : {}),
        });
    }
}
