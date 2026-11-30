/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientError, TransportRequest } from 'hapic';
import {
    isClientError,
    isHttpResponseError,
    isNetworkError,
} from 'hapic';
import { describe, expect, it } from 'vitest';
import { Client, ClientAuthenticationHook } from '../../src/index.ts';
import type { ClientOptions } from '../../src/index.ts';

type Transport = NonNullable<ClientOptions['transport']>;

function createTransport(
    handler: (request: TransportRequest) => Response | Promise<Response>,
) : { transport: Transport, requests: TransportRequest[] } {
    const requests : TransportRequest[] = [];

    return {
        requests,
        transport: {
            dispatch: async (request) => {
                requests.push(request);

                return handler(request);
            },
        },
    };
}

function json(status: number, body: Record<string, any>) : Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
    });
}

async function catchClientError(promise: Promise<unknown>) : Promise<ClientError> {
    try {
        await promise;
    } catch (e) {
        if (isClientError(e)) {
            return e;
        }

        throw e;
    }

    throw new Error('The request did not fail.');
}

describe('src/client (error transform)', () => {
    it('should throw an entity request failure without the request headers or body', async () => {
        const { transport } = createTransport(() => json(400, {
            code: 'bad_request',
            message: 'The name is invalid.',
        }));
        const client = new Client({ baseURL: 'http://fake.test/', transport });

        client.setAuthorizationHeader({ type: 'Bearer', token: 'secret-token' });

        const error = await catchClientError(client.role.create({ name: 'secret-body' }));

        expect(isHttpResponseError(error)).toBe(true);
        expect(error.message).toEqual('The name is invalid.');
        expect(error.request).toEqual({ method: 'POST', url: 'http://fake.test/roles' });
        expect(error.response?.status).toEqual(400);
        expect(error.response?.data).toEqual({ code: 'bad_request', message: 'The name is invalid.' });
        expect(JSON.stringify(error)).not.toContain('secret');
    });

    it('should keep the cause of a request that got no answer', async () => {
        const reason = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:3001'), { code: 'ECONNREFUSED' });
        const { transport } = createTransport(() => {
            throw reason;
        });
        const client = new Client({ baseURL: 'http://fake.test/', transport });

        client.setAuthorizationHeader({ type: 'Bearer', token: 'secret-token' });

        const error = await catchClientError(client.realm.getMany());

        expect(isNetworkError(error)).toBe(true);
        expect(error.cause).toBe(reason);
        expect(error.request).toEqual({ method: 'GET', url: 'http://fake.test/realms' });
    });

    it('should strip a refused refresh that escapes through the authentication hook', async () => {
        const { transport } = createTransport((request) => {
            if (new URL(request.url).pathname === '/token') {
                return json(400, { error: 'invalid_grant', message: 'The refresh token is invalid.' });
            }

            return json(401, { code: 'expired_token', message: 'The token is expired.' });
        });
        const client = new Client({ baseURL: 'http://fake.test/', transport });
        const hook = new ClientAuthenticationHook({
            timer: false,
            tokenCreator: () => client.token.createWithRefreshToken({ refresh_token: 'secret-refresh-token' }),
        });

        hook.attach(client);
        hook.setAuthorizationHeader({ type: 'Bearer', token: 'secret-token' });

        const error = await catchClientError(client.realm.getMany());

        expect(error.request).toEqual({ method: 'POST', url: 'http://fake.test/token' });
        expect(JSON.stringify(error)).not.toContain('secret');
    });

    it('should still let the authentication hook refresh and replay a 401', async () => {
        const { transport, requests } = createTransport((request) => {
            if (new URL(request.url).pathname === '/token') {
                return json(200, {
                    access_token: 'at-1',
                    expires_in: 900,
                    token_type: 'Bearer',
                });
            }

            if (new Headers(request.headers as HeadersInit).get('authorization') === 'Bearer at-1') {
                return json(200, { data: [], meta: { total: 0 } });
            }

            return json(401, { message: 'Unauthorized' });
        });
        const client = new Client({ baseURL: 'http://fake.test/', transport });
        const hook = new ClientAuthenticationHook({
            timer: false,
            tokenCreator: () => client.token.createWithRefreshToken({ refresh_token: 'rt' }),
        });

        hook.attach(client);
        hook.setAuthorizationHeader({ type: 'Bearer', token: 'at-0' });

        await expect(client.realm.getMany()).resolves.toMatchObject({ data: [] });
        expect(requests.map((request) => new URL(request.url).pathname)).toEqual(['/realms', '/token', '/realms']);
    });

    it('should let a caller\'s own transform replace the default', async () => {
        const { transport } = createTransport(() => json(500, { message: 'Internal' }));
        const client = new Client({
            baseURL: 'http://fake.test/',
            transport,
            errorTransform: (error) => error,
        });

        client.setAuthorizationHeader({ type: 'Bearer', token: 'secret-token' });

        const error = await catchClientError(client.realm.getMany());

        expect(new Headers(error.request.headers as HeadersInit).get('authorization')).toEqual('Bearer secret-token');
    });
});
