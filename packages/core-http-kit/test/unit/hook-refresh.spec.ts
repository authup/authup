/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TransportRequest } from 'hapic';
import { describe, expect, it } from 'vitest';
import { Client, ClientAuthenticationHook, ClientAuthenticationHookEventName } from '../../src/index.ts';
import type { ClientAuthenticationHookRetry, ClientOptions } from '../../src/index.ts';

type Transport = NonNullable<ClientOptions['transport']>;

type Answer = { status: number, body: Record<string, any> };

type Handler = (request: TransportRequest) => Answer | Promise<Answer>;

function createTransport(handler: Handler) : { transport: Transport, requests: TransportRequest[] } {
    const requests : TransportRequest[] = [];

    return {
        requests,
        transport: {
            dispatch: async (request) => {
                requests.push(request);

                const { status, body } = await handler(request);

                return new Response(JSON.stringify(body), {
                    status,
                    headers: { 'content-type': 'application/json' },
                });
            },
        },
    };
}

function readAuthorization(request: TransportRequest) : string | null {
    return new Headers(request.headers as HeadersInit).get('authorization');
}

function isTokenRequest(request: TransportRequest) {
    return new URL(request.url).pathname === '/token';
}

function settlesWithin<T>(promise: Promise<T>, ms: number) : Promise<'resolved' | 'rejected' | 'hang'> {
    return Promise.race([
        promise.then(() => 'resolved' as const, () => 'rejected' as const),
        new Promise<'hang'>((resolve) => {
            setTimeout(() => resolve('hang'), ms);
        }),
    ]);
}

const TOKEN_REFUSED : Answer = {
    status: 401,
    body: {
        code: 'invalid_client',
        error: 'invalid_client',
        message: 'Client authentication failed',
    },
};

const TOKEN_EXPIRED : Answer = {
    status: 401,
    body: {
        code: 'expired_token',
        message: 'The token is expired.',
    },
};

function tokenGranted(accessToken: string) : Answer {
    return {
        status: 200,
        body: {
            access_token: accessToken,
            expires_in: 900,
            token_type: 'Bearer',
        },
    };
}

/**
 * The token creator posts /token on the very client the hook is
 * attached to, which is the shape that used to deadlock.
 */
function createHookedClient(handler: Handler, options: { retry?: ClientAuthenticationHookRetry } = {}) {
    const { transport, requests } = createTransport(handler);
    const client = new Client({ baseURL: 'http://fake.test/', transport });

    const hook = new ClientAuthenticationHook({
        timer: false,
        ...options,
        tokenCreator: () => client.token.createWithRefreshToken({ refresh_token: 'rt' }),
    });

    hook.attach(client);
    hook.setAuthorizationHeader({ type: 'Bearer', token: 'at-0' });

    return {
        client,
        hook,
        requests,
    };
}

describe('src/hook (refresh on the hooked client)', () => {
    it('should reject a refresh refused by the token endpoint instead of hanging', async () => {
        const { client, hook } = createHookedClient((request) => {
            if (isTokenRequest(request)) {
                return TOKEN_REFUSED;
            }

            return TOKEN_EXPIRED;
        });

        expect(await settlesWithin(client.realm.getMany(), 1000)).toEqual('rejected');
        expect(await settlesWithin(hook.refresh(), 1000)).toEqual('rejected');
    });

    it('should keep its header when the refresh is answered with an outage', async () => {
        const { client, hook } = createHookedClient((request) => {
            if (isTokenRequest(request)) {
                return { status: 503, body: {} };
            }

            return TOKEN_EXPIRED;
        });

        let unset = 0;

        hook.on(ClientAuthenticationHookEventName.HEADER_UNSET, () => {
            unset += 1;
        });

        await expect(hook.refresh()).rejects.toMatchObject({ status: 503 });

        expect(unset).toEqual(0);
        expect(client.getAuthorizationHeader()).toEqual('Bearer at-0');
    });

    it.each([403, 404])('should keep its header when the refresh is answered %i', async (status) => {
        // A token client of its own, as the kit builds one: a header-less 403
        // on the hooked client is answered by a refresh of its own.
        const tokenClient = new Client({
            baseURL: 'http://fake.test/',
            transport: createTransport(() => ({ status, body: {} })).transport,
        });
        const client = new Client({
            baseURL: 'http://fake.test/',
            transport: createTransport(() => TOKEN_EXPIRED).transport,
        });
        const hook = new ClientAuthenticationHook({
            timer: false,
            tokenCreator: () => tokenClient.token.createWithRefreshToken({ refresh_token: 'rt' }),
        });

        hook.attach(client);
        hook.setAuthorizationHeader({ type: 'Bearer', token: 'at-0' });

        let unset = 0;

        hook.on(ClientAuthenticationHookEventName.HEADER_UNSET, () => {
            unset += 1;
        });

        await expect(hook.refresh()).rejects.toMatchObject({ status });

        expect(unset).toEqual(0);
        expect(client.getAuthorizationHeader()).toEqual('Bearer at-0');
    });

    it('should unset its header when the refresh grant is refused', async () => {
        const { client, hook } = createHookedClient((request) => {
            if (isTokenRequest(request)) {
                return { status: 400, body: { error: 'invalid_grant' } };
            }

            return TOKEN_EXPIRED;
        });

        let unset = 0;

        hook.on(ClientAuthenticationHookEventName.HEADER_UNSET, () => {
            unset += 1;
        });

        await expect(hook.refresh()).rejects.toMatchObject({ status: 400 });

        expect(unset).toEqual(1);
        expect(client.getAuthorizationHeader()).toBeUndefined();
    });

    it('should refresh again after a refused refresh and replay with the new token', async () => {
        let tokenAnswers = [TOKEN_REFUSED, tokenGranted('at-2')];

        const { client, requests } = createHookedClient((request) => {
            if (isTokenRequest(request)) {
                const [next, ...rest] = tokenAnswers;

                tokenAnswers = rest;

                return next!;
            }

            if (readAuthorization(request) === 'Bearer at-2') {
                return { status: 200, body: { data: [], meta: { total: 0 } } };
            }

            return TOKEN_EXPIRED;
        });

        expect(await settlesWithin(client.realm.getMany(), 1000)).toEqual('rejected');
        expect(await settlesWithin(client.realm.getMany(), 1000)).toEqual('resolved');

        const replayed = requests[requests.length - 1]!;

        expect(isTokenRequest(replayed)).toBe(false);
        expect(readAuthorization(replayed)).toEqual('Bearer at-2');
    });

    it('should refresh and replay a request answered with a jwt code', async () => {
        const { client, requests } = createHookedClient((request) => {
            if (isTokenRequest(request)) {
                return tokenGranted('at-1');
            }

            if (readAuthorization(request) === 'Bearer at-1') {
                return { status: 200, body: { data: [], meta: { total: 0 } } };
            }

            return TOKEN_EXPIRED;
        });

        expect(await settlesWithin(client.realm.getMany(), 1000)).toEqual('resolved');
        expect(requests.filter(isTokenRequest)).toHaveLength(1);
        expect(readAuthorization(requests[requests.length - 1]!)).toEqual('Bearer at-1');
    });

    it('should let a second request wait for an in-flight refresh and replay it', async () => {
        const tokenGate = Promise.withResolvers<void>();

        const { client, requests } = createHookedClient(async (request) => {
            if (isTokenRequest(request)) {
                await tokenGate.promise;

                return tokenGranted('at-1');
            }

            if (readAuthorization(request) === 'Bearer at-1') {
                return { status: 200, body: { data: [], meta: { total: 0 } } };
            }

            return TOKEN_EXPIRED;
        });

        const first = client.realm.getMany();
        const second = client.user.getMany();

        // both requests failed and the refresh is waiting on /token
        while (requests.length < 3) {
            await new Promise((resolve) => {
                setTimeout(resolve, 1);
            });
        }

        tokenGate.resolve();

        expect(await settlesWithin(first, 1000)).toEqual('resolved');
        expect(await settlesWithin(second, 1000)).toEqual('resolved');
        expect(requests.filter(isTokenRequest)).toHaveLength(1);
    });
});

describe('src/hook (requests sent before a refresh)', () => {
    it('should replay a request that still carried the header before the refresh', async () => {
        const gate = Promise.withResolvers<void>();

        const { client, requests } = createHookedClient(async (request) => {
            if (isTokenRequest(request)) {
                return tokenGranted('at-1');
            }

            if (readAuthorization(request) === 'Bearer at-1') {
                return { status: 200, body: { data: [], meta: { total: 0 } } };
            }

            // the second request is answered after the first one's refresh
            if (new URL(request.url).pathname === '/users') {
                await gate.promise;
            }

            return TOKEN_EXPIRED;
        });

        const second = client.user.getMany();

        expect(await settlesWithin(client.realm.getMany(), 1000)).toEqual('resolved');
        expect(client.getAuthorizationHeader()).toEqual('Bearer at-1');

        gate.resolve();

        expect(await settlesWithin(second, 1000)).toEqual('resolved');
        expect(readAuthorization(requests[requests.length - 1]!)).toEqual('Bearer at-1');
    });

    it('should replay a request the session was rotated under many times meanwhile', async () => {
        const gate = Promise.withResolvers<void>();

        const {
            client,
            hook,
            requests,
        } = createHookedClient(async (request) => {
            if (isTokenRequest(request)) {
                return tokenGranted('at-9');
            }

            if (readAuthorization(request) === 'Bearer at-9') {
                return { status: 200, body: { data: [], meta: { total: 0 } } };
            }

            await gate.promise;

            return TOKEN_EXPIRED;
        });

        const pending = client.user.getMany();

        await new Promise((resolve) => {
            setTimeout(resolve, 0);
        });

        for (let i = 1; i <= 8; i++) {
            hook.setAuthorizationHeader({ type: 'Bearer', token: `at-${i}` });
        }

        gate.resolve();

        expect(await settlesWithin(pending, 1000)).toEqual('resolved');
        expect(readAuthorization(requests[requests.length - 1]!)).toEqual('Bearer at-9');
    });

    it('should reject a request refused with an Authorization header of its own without refreshing', async () => {
        const { client, requests } = createHookedClient((request) => {
            if (isTokenRequest(request)) {
                return tokenGranted('at-1');
            }

            return TOKEN_EXPIRED;
        });

        await expect(client.realm.getMany({}, { authorizationHeader: { type: 'Bearer', token: 'mine' } }))
            .rejects.toMatchObject({ response: { status: 401 } });

        expect(requests.filter(isTokenRequest)).toHaveLength(0);
        expect(client.getAuthorizationHeader()).toEqual('Bearer at-0');
    });
});

describe('src/hook (retry safe)', () => {
    function createSafeClient() {
        return createHookedClient((request) => {
            if (isTokenRequest(request)) {
                return tokenGranted('at-1');
            }

            if (readAuthorization(request) === 'Bearer at-1') {
                return { status: 200, body: { data: [], meta: { total: 0 } } };
            }

            return TOKEN_EXPIRED;
        }, { retry: 'safe' });
    }

    it('should refresh and replay a GET', async () => {
        const { client, requests } = createSafeClient();

        expect(await settlesWithin(client.realm.getMany(), 1000)).toEqual('resolved');
        expect(requests.filter(isTokenRequest)).toHaveLength(1);
    });

    it('should refresh once and reject a POST with its own error', async () => {
        const { client, requests } = createSafeClient();

        await expect(client.realm.create({ name: 'foo' }))
            .rejects.toMatchObject({ response: { status: 401 } });

        expect(requests.filter(isTokenRequest)).toHaveLength(1);
        expect(requests.filter((request) => !isTokenRequest(request))).toHaveLength(1);
        expect(client.getAuthorizationHeader()).toEqual('Bearer at-1');
    });
});

describe('src/hook (retry disabled)', () => {
    function createNonRetryingClient(answer: Answer) {
        const context = createHookedClient(
            (request) => (isTokenRequest(request) ? tokenGranted('at-1') : answer),
            { retry: false },
        );

        const events : string[] = [];

        context.hook.on(ClientAuthenticationHookEventName.REFRESH_FAILED, () => {
            events.push('refreshFailed');
        });
        context.hook.on(ClientAuthenticationHookEventName.HEADER_UNSET, () => {
            events.push('headerUnset');
        });

        return { ...context, events };
    }

    it.each([
        ['a jwt code', TOKEN_EXPIRED],
        ['a plain 401', { status: 401, body: { message: 'Unauthorized' } }],
    ])('should reject a request answered with %s without refreshing', async (_, answer) => {
        const {
            client,
            requests,
            events,
        } = createNonRetryingClient(answer);

        await expect(client.realm.getMany()).rejects.toMatchObject({ response: { status: 401 } });

        expect(requests.filter(isTokenRequest)).toHaveLength(0);
        expect(events).toEqual([]);
        expect(client.getAuthorizationHeader()).toEqual('Bearer at-0');
    });

    it('should reject a 403 sent without a bearer without refreshing', async () => {
        const { client, requests } = createNonRetryingClient({
            status: 403,
            body: { message: 'Forbidden' },
        });

        client.unsetAuthorizationHeader();

        await expect(client.realm.getMany()).rejects.toMatchObject({ response: { status: 403 } });

        expect(requests.filter(isTokenRequest)).toHaveLength(0);
    });

    it('should reject a request answered with a jwk code without unsetting the header', async () => {
        const { client, events } = createNonRetryingClient({
            status: 404,
            body: { code: 'jwk_not_found', message: 'The key was not found.' },
        });

        await expect(client.realm.getMany()).rejects.toMatchObject({ response: { status: 404 } });

        expect(events).toEqual([]);
        expect(client.getAuthorizationHeader()).toEqual('Bearer at-0');
    });

    it('should keep its header when a request with an older one is refused for its key', async () => {
        const { promise: gate, resolve: release } = Promise.withResolvers<void>();
        const { client, hook } = createHookedClient(async () => {
            await gate;

            return { status: 404, body: { code: 'jwk_not_found', message: 'The key was not found.' } };
        });

        const pending = client.realm.getMany();

        await new Promise((resolve) => {
            setTimeout(resolve, 0);
        });
        hook.setAuthorizationHeader({ type: 'Bearer', token: 'at-1' });
        release();

        await expect(pending).rejects.toMatchObject({ response: { status: 404 } });
        expect(client.getAuthorizationHeader()).toEqual('Bearer at-1');
    });
});
