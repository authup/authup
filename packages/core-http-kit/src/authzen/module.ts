/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    AuthZENDecision,
    AuthZENEvaluationRequest,
    AuthZENEvaluationResponse,
    AuthZENEvaluationsRequest,
    AuthZENRequestOptions,
    IAuthZENClient,
} from '@authup/access';
import { isObject } from '@authup/kit';
import { Client } from '../client/index.ts';
import type { ClientOptions, IClient } from '../client/index.ts';
import { ClientAuthenticationHook } from '../hook/index.ts';
import type { ClientTokenCreatorCredentials } from '../token-creator/index.ts';
import { createClientTokenCreator } from '../token-creator/index.ts';

function toDecision(entry: AuthZENEvaluationResponse | undefined, maxAge: number | undefined) : AuthZENDecision {
    if (!isObject(entry) || typeof entry.decision !== 'boolean') {
        throw new Error('authup answered without a boolean decision.');
    }

    return {
        decision: entry.decision,
        ...(typeof maxAge === 'number' ? { maxAge } : {}),
    };
}

/**
 * The `IAuthZENClient` of `@authup/access` over a `Client`: what the
 * fallback of an authorization evaluator asks authup's evaluation endpoint
 * through. Whatever credential the client carries is the one asking, so it
 * needs `permission_check` to ask about anyone but itself.
 */
export function createAuthZENClient(client: Pick<IClient, 'authzen'>) : IAuthZENClient {
    return {
        async evaluate(request: AuthZENEvaluationRequest, options: AuthZENRequestOptions = {}) {
            const { data, maxAge } = await client.authzen.evaluateWithMaxAge(request, options);

            return toDecision(data, maxAge);
        },
        async evaluateMany(request: AuthZENEvaluationsRequest, options: AuthZENRequestOptions = {}) {
            const { data, maxAge } = await client.authzen.evaluateManyWithMaxAge(request, options);

            if (!isObject(data) || !Array.isArray(data.evaluations)) {
                throw new Error('authup answered without evaluations.');
            }

            return data.evaluations.map((entry) => toDecision(entry, maxAge));
        },
    };
}

export type AuthZENCredentialsClientOptions = {
    /**
     * The client options, `baseURL` (authup's public url) at least.
     */
    client: ClientOptions,
    /**
     * The client credentials the decisions are asked with: a token is minted
     * with them on the first request and minted again whenever authup refuses
     * it, so it never needs renewing by hand.
     */
    credentials: ClientTokenCreatorCredentials,
};

/**
 * {@link createAuthZENClient} over a `Client` authenticated with client
 * credentials, the way a resource server reaches authup.
 */
export function createAuthZENCredentialsClient(options: AuthZENCredentialsClientOptions) : IAuthZENClient {
    const client = new Client(options.client);
    const hook = new ClientAuthenticationHook({
        tokenCreator: createClientTokenCreator(options.credentials, { client: options.client }),
        timer: false,
    });

    hook.attach(client);

    return createAuthZENClient(client);
}
