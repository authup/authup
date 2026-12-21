/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CookieName } from '@authup/core-http-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { FakeClient, FakeHandler, FakeRequest } from '@authup/core-http-kit/testing';
import { describe, expect, it } from 'vitest';
import {
    StoreAuthStatus,
    StoreDispatcherEventName,
    createStore,
    createStoreDispatcher,
} from '../../../../src/core/store/index.ts';

const GRANT_RESPONSE = {
    access_token: 'at-1',
    token_type: 'Bearer',
    expires_in: 3600,
    refresh_token: 'rt-1',
    id_token: 'idt-1',
};

const INTROSPECTION_RESPONSE = {
    active: true,
    exp: 9999999999,
    sub: 'user-1',
    sub_kind: 'user',
    name: 'admin',
    session_id: 'sess-1',
    realm_id: 'realm-1',
    realm_name: 'master',
    permissions: [],
};

function answer(status: number, data: Record<string, unknown> = {}) : Error {
    return Object.assign(new Error(`status ${status}`), { response: { status, data } });
}

function buildStore(handlers: Record<string, FakeHandler> = {}, cookies?: Map<string, string>) {
    const httpClient = createFakeClient({
        handlers: {
            'POST /token': () => ({ ...GRANT_RESPONSE }),
            'POST /token/introspect': () => ({ ...INTROSPECTION_RESPONSE }),
            'POST /authorization/check': () => [],
            'POST /token/revoke': () => ({}),
            ...handlers,
        },
    });

    const dispatcher = createStoreDispatcher();
    const store = createStore({
        httpClient,
        dispatcher,
        ...(cookies ? { readStored: (key: string) => cookies.get(key) } : {}),
    });

    const events : string[] = [];

    dispatcher.on('*', (...args) => {
        events.push(args[0]);
    });

    return {
        store,
        httpClient,
        events,
    };
}

function requestsTo(httpClient: FakeClient, path: string) : FakeRequest[] {
    return httpClient.requests.filter(
        (request) => new URL(request.url, 'http://localhost').pathname === path,
    );
}

describe('core/store (outage)', () => {
    it.each([429, 503])('keeps the session when the refresh is answered %i', async (status) => {
        const { store, httpClient } = buildStore({
            'POST /token': () => {
                throw answer(status);
            },
        });

        store.refreshToken.value = 'rt-0';

        await expect(store.resolve()).rejects.toMatchObject({ response: { status } });

        expect(store.refreshToken.value).toEqual('rt-0');
        expect(store.status.value).toEqual(StoreAuthStatus.RESTORING);
        expect(requestsTo(httpClient, '/token/revoke')).toHaveLength(0);
    });

    it.each([
        [403, {}],
        [404, {}],
        [400, { code: 'bad_request' }],
        [400, { error: 'invalid_request' }],
    ])('keeps the session when the refresh is answered %i %j', async (status, data) => {
        const { store, httpClient } = buildStore({
            'POST /token': () => {
                throw answer(status, data);
            },
        });

        store.refreshToken.value = 'rt-0';

        await expect(store.resolve()).rejects.toMatchObject({ response: { status } });

        expect(store.refreshToken.value).toEqual('rt-0');
        expect(store.status.value).toEqual(StoreAuthStatus.RESTORING);
        expect(requestsTo(httpClient, '/token/revoke')).toHaveLength(0);
    });

    it('keeps both tokens when every request of a page load is answered 404', async () => {
        const { store, httpClient } = buildStore({
            'POST /token/introspect': () => {
                throw answer(404);
            },
            'POST /token': () => {
                throw answer(404);
            },
        });

        store.accessToken.value = 'at-0';
        store.refreshToken.value = 'rt-0';

        await expect(store.resolve()).rejects.toMatchObject({ response: { status: 404 } });

        expect(store.accessToken.value).toEqual('at-0');
        expect(store.refreshToken.value).toEqual('rt-0');
        expect(requestsTo(httpClient, '/token/revoke')).toHaveLength(0);
    });

    it.each([
        [401, {}],
        [400, { error: 'invalid_client' }],
        [400, { error: 'unauthorized_client' }],
    ])('ends the session when the refresh is answered %i %j', async (status, data) => {
        const { store, httpClient } = buildStore({
            'POST /token': () => {
                throw answer(status, data);
            },
        });

        store.refreshToken.value = 'rt-0';

        await expect(store.resolve()).rejects.toMatchObject({ response: { status } });

        expect(store.refreshToken.value).toBeNull();
        expect(store.status.value).toEqual(StoreAuthStatus.UNAUTHENTICATED);
        expect(requestsTo(httpClient, '/token/revoke')).toHaveLength(1);
    });

    it('ends the session when the refresh is refused', async () => {
        const { store, httpClient } = buildStore({
            'POST /token': () => {
                throw answer(400, { error: 'invalid_grant' });
            },
        });

        store.refreshToken.value = 'rt-0';

        await expect(store.resolve()).rejects.toMatchObject({ response: { status: 400 } });

        expect(store.refreshToken.value).toBeNull();
        expect(store.status.value).toEqual(StoreAuthStatus.UNAUTHENTICATED);
        expect(requestsTo(httpClient, '/token/revoke')).toHaveLength(1);
    });

    it('exchanges a stored refresh token instead of adopting a lapsed stored access token', async () => {
        const cookies = new Map<string, string>([
            [CookieName.REFRESH_TOKEN, 'rt-9'],
            [CookieName.ACCESS_TOKEN, 'at-9'],
            [CookieName.ACCESS_TOKEN_EXPIRE_DATE, new Date(Date.now() - 1000).toISOString()],
        ]);
        const { store, httpClient } = buildStore({}, cookies);

        store.refreshToken.value = 'rt-0';

        await store.resolve();

        expect(requestsTo(httpClient, '/token').map((request) => (request.body as Record<string, string>).refresh_token))
            .toEqual(['rt-9']);
        expect(requestsTo(httpClient, '/token/introspect').map((request) => (request.body as Record<string, string>).token))
            .not.toContain('at-9');
        expect(store.status.value).toEqual(StoreAuthStatus.AUTHENTICATED);
    });

    it('keeps both tokens when the introspection of a page load gets a 503', async () => {
        let down = true;

        const { store, httpClient } = buildStore({
            'POST /token/introspect': () => {
                if (down) {
                    throw answer(503);
                }

                return { ...INTROSPECTION_RESPONSE };
            },
        });

        store.accessToken.value = 'at-0';
        store.refreshToken.value = 'rt-0';

        await expect(store.resolve()).rejects.toMatchObject({ response: { status: 503 } });

        expect(store.accessToken.value).toEqual('at-0');
        expect(store.refreshToken.value).toEqual('rt-0');
        expect(requestsTo(httpClient, '/token')).toHaveLength(0);
        expect(requestsTo(httpClient, '/token/revoke')).toHaveLength(0);

        down = false;

        await new Promise((resolve) => {
            setTimeout(resolve, 0);
        });
        await store.resolve();

        expect(store.status.value).toEqual(StoreAuthStatus.AUTHENTICATED);
        expect(store.accessToken.value).toEqual('at-0');
    });
});

describe('core/store (login over a session)', () => {
    it('replaces the session in one change and revokes the old one afterwards', async () => {
        const {
            store, 
            httpClient, 
            events, 
        } = buildStore();

        store.accessToken.value = 'old-at';
        store.refreshToken.value = 'old-rt';
        store.idToken.value = 'old-idt';

        await store.exchangeAuthorizationCode('code-1');

        expect(events.filter((name) => name === StoreDispatcherEventName.ACCESS_TOKEN_UPDATED)).toHaveLength(1);
        expect(events.filter((name) => name === StoreDispatcherEventName.USER_UPDATED)).toHaveLength(1);
        expect(store.accessToken.value).toEqual('at-1');
        expect(store.idToken.value).toEqual('idt-1');
        expect(store.user.value).toMatchObject({ id: 'user-1' });

        const requests = httpClient.requests.map((request) => new URL(request.url, 'http://localhost').pathname);

        expect(requests.indexOf('/token/introspect')).toBeLessThan(requests.indexOf('/token/revoke'));
        expect(requestsTo(httpClient, '/token/revoke').map((request) => (request.body as Record<string, string>).token))
            .toEqual(['old-at', 'old-rt']);
    });

    it('takes the user of the new session, also under the same id', async () => {
        const { store, events } = buildStore();

        store.accessToken.value = 'old-at';
        store.setUser({
            id: 'user-1',
            name: 'old-name',
            displayName: null,
            email: '',
        });
        events.length = 0;

        await store.login({ name: 'admin', password: 'start123' });

        expect(store.user.value).toMatchObject({ id: 'user-1', name: 'admin' });
        expect(events).toContain(StoreDispatcherEventName.USER_UPDATED);
    });

    it('drops an id token the new grant does not replace', async () => {
        const { store } = buildStore({
            'POST /token': () => ({
                access_token: 'at-1',
                token_type: 'Bearer',
                expires_in: 3600,
                refresh_token: 'rt-1',
            }),
        });

        store.accessToken.value = 'old-at';
        store.idToken.value = 'old-idt';

        await store.login({ name: 'admin', password: 'start123' });

        expect(store.idToken.value).toBeNull();
    });

    it('keeps the old session when the new one cannot be resolved', async () => {
        const { store, httpClient } = buildStore({
            'POST /token/introspect': () => {
                throw answer(503);
            },
        });

        store.accessToken.value = 'old-at';
        store.refreshToken.value = 'old-rt';

        await expect(store.exchangeAuthorizationCode('code-1')).rejects.toMatchObject({ response: { status: 503 } });

        expect(store.accessToken.value).toEqual('old-at');
        expect(store.refreshToken.value).toEqual('old-rt');
        expect(requestsTo(httpClient, '/token/revoke').map((request) => (request.body as Record<string, string>).token))
            .toEqual(['at-1', 'rt-1']);
    });
});

describe('core/store (logout in another tab)', () => {
    it('ends the session on resolve once the refresh token cookie is gone', async () => {
        const cookies = new Map<string, string>([[CookieName.REFRESH_TOKEN, 'rt-0']]);
        const {
            store, 
            httpClient, 
            events, 
        } = buildStore({}, cookies);

        store.accessToken.value = 'at-0';
        store.refreshToken.value = 'rt-0';

        await store.resolve();

        expect(store.status.value).toEqual(StoreAuthStatus.AUTHENTICATED);

        cookies.clear();

        await new Promise((resolve) => {
            setTimeout(resolve, 0);
        });
        await store.resolve();

        expect(store.status.value).toEqual(StoreAuthStatus.UNAUTHENTICATED);
        expect(events).toContain(StoreDispatcherEventName.SESSION_EXPIRED);
        expect(requestsTo(httpClient, '/token')).toHaveLength(0);
    });

    it('never presents the token it holds in memory once the cookie is gone', async () => {
        const cookies = new Map<string, string>([[CookieName.REFRESH_TOKEN, 'rt-0']]);
        const { store, httpClient } = buildStore({}, cookies);

        store.accessToken.value = 'at-0';
        store.refreshToken.value = 'rt-0';

        await store.resolve();

        cookies.clear();

        let presented : string | undefined;

        await expect(store.acquireTokenGrant('rt-0', async (token) => {
            presented = token;

            return { ...GRANT_RESPONSE };
        })).rejects.toThrow('The session was ended in another tab.');

        expect(presented).toBeUndefined();
        expect(store.refreshToken.value).toBeNull();
        expect(requestsTo(httpClient, '/token/revoke').map((request) => (request.body as Record<string, string>).token))
            .toEqual(['at-0', 'rt-0']);
    });

    it('goes on refreshing for a host that keeps no cookies', async () => {
        const { store } = buildStore({}, new Map());

        store.refreshToken.value = 'rt-0';

        await store.resolve();

        expect(store.status.value).toEqual(StoreAuthStatus.AUTHENTICATED);
        expect(store.accessToken.value).toEqual('at-1');
    });
});
