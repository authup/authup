/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { deserialize, serialize } from '@rapiq/core';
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

function toDecision(payload: unknown, maxAge: number | undefined) : AuthZENDecision {
    if (!isObject(payload) || typeof payload.decision !== 'boolean') {
        throw new Error('The policy decision point answered without a boolean decision.');
    }

    return {
        decision: payload.decision,
        ...(typeof maxAge === 'number' ? { maxAge } : {}),
    };
}

/**
 * An AuthZEN 1.0 client over `fetch`. A redirect is refused, so the
 * configured url is the only address asked.
 */
export class AuthZENHTTPClient implements IAuthZENClient {
    protected options: AuthZENHTTPClientOptions;

    constructor(options: AuthZENHTTPClientOptions) {
        this.options = options;

        if (options.batchUrl) {
            this.evaluateMany = this.requestMany;
        }
    }

    evaluateMany?: IAuthZENClient['evaluateMany'];

    async evaluate(request: AuthZENEvaluationRequest, options: AuthZENRequestOptions = {}) : Promise<AuthZENDecision> {
        const { payload, maxAge } = await this.request(this.options.url, request, options);

        return toDecision(payload, maxAge);
    }

    protected async requestMany(
        request: AuthZENEvaluationsRequest,
        options: AuthZENRequestOptions = {},
    ) : Promise<AuthZENDecision[]> {
        const { payload, maxAge } = await this.request(this.options.batchUrl!, request, options);

        if (!isObject(payload) || !Array.isArray(payload.evaluations)) {
            throw new Error('The policy decision point answered without evaluations.');
        }

        return payload.evaluations.map((entry: unknown) => toDecision(entry, maxAge));
    }

    protected async request(
        url: string,
        body: unknown,
        options: AuthZENRequestOptions,
    ) : Promise<{ payload: unknown, maxAge?: number }> {
        let response = await this.send(url, body, options);

        if (response.status === 401 && this.options.authorization?.invalidate) {
            this.options.authorization.invalidate();

            response = await this.send(url, body, options);
        }

        if (response.status !== 200) {
            throw new Error(`The policy decision point answered ${response.status}.`);
        }

        return {
            payload: deserialize(await response.text()),
            maxAge: readAuthZENMaxAge(response.headers.get('cache-control')),
        };
    }

    protected async send(url: string, body: unknown, options: AuthZENRequestOptions) : Promise<Response> {
        const fetcher = this.options.fetch ?? globalThis.fetch;
        const headers : Record<string, string> = {
            'content-type': 'application/json',
            accept: 'application/json',
        };

        const authorization = await this.options.authorization?.get();

        if (authorization) {
            headers.authorization = authorization;
        }

        return fetcher(url, {
            method: 'POST',
            headers,
            body: serialize(body),
            ...(options.signal ? { signal: options.signal } : {}),
            redirect: 'error',
        });
    }
}
