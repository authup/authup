/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createFakeClient } from '@authup/core-http-kit/testing';
import type { FakeClient, FakeHandlerMap, FakeRequest } from '@authup/core-http-kit/testing';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ref } from 'vue';
import { createStore, createStoreDispatcher } from '../../../../src/core/store/index.ts';

// The debounce the store applies before a change goes up.
const WRITE_DELAY = 300;

type BuildOptions = {
    claims?: Record<string, string>,
    locale?: string,
    colorMode?: string,
    cookieSession?: boolean,
    handlers?: FakeHandlerMap
};

function buildStore(options: BuildOptions = {}) {
    const locale = ref(options.locale ?? 'auto');
    const colorMode = ref(options.colorMode ?? 'system');

    const httpClient = createFakeClient({
        handlers: {
            'POST /token/introspect': () => ({
                active: true,
                exp: 9999999999,
                sub: 'user-1',
                sub_kind: 'user',
                name: 'admin',
                realm_id: 'realm-1',
                realm_name: 'master',
                permissions: [],
                ...options.claims,
            }),
            'POST /users/:id': (request) => ({
                data: { id: request.params.id, ...(request.body as Record<string, unknown>) },
                meta: {},
            }),
            'POST /token/revoke': () => ({}),
            ...options.handlers,
        },
    });

    const store = createStore({
        httpClient,
        dispatcher: createStoreDispatcher(),
        cookieSession: options.cookieSession,
        preferences: { locale, colorMode },
    });

    return {
        store,
        httpClient,
        locale,
        colorMode,
    };
}

function preferenceRequests(httpClient: FakeClient) : FakeRequest[] {
    return httpClient.requests.filter(
        (request) => new URL(request.url, 'http://localhost').pathname.startsWith('/users/'),
    );
}

function pathname(request: FakeRequest) : string {
    return new URL(request.url, 'http://localhost').pathname;
}

function authorization(request: FakeRequest) : string | null {
    return new Headers(request.headers).get('authorization');
}

const INTROSPECTION = {
    active: true,
    exp: 9999999999,
    sub: 'user-1',
    sub_kind: 'user',
    name: 'admin',
    realm_id: 'realm-1',
    realm_name: 'master',
    permissions: [],
};

describe('core/store/preferences', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('seeds both refs from the introspection claims without writing them back', async () => {
        const {
            store,
            httpClient,
            locale,
            colorMode,
        } = buildStore({ claims: { locale: 'de', color_mode: 'dark' } });

        store.accessToken.value = 'abc';
        await store.resolve();

        expect(locale.value).toEqual('de');
        expect(colorMode.value).toEqual('dark');

        // the seed assigns the refs, which fires their watchers: the
        // account's own value must not echo straight back up.
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        expect(preferenceRequests(httpClient)).toHaveLength(0);
    });

    it('writes an explicit browser value up once when the account holds none', async () => {
        const { store, httpClient } = buildStore({ locale: 'fr' });

        store.accessToken.value = 'abc';
        await store.resolve();
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        const requests = preferenceRequests(httpClient);

        expect(requests).toHaveLength(1);
        expect(requests[0].method).toEqual('POST');
        expect(pathname(requests[0])).toEqual('/users/user-1');
        expect(requests[0].body).toEqual({ locale: 'fr' });

        // a second commit that still reports no value does not write again
        store.applyTokenGrantResponse({
            access_token: 'abc',
            token_type: 'Bearer',
            expires_in: 3600,
        });
        await store.resolve();
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        expect(preferenceRequests(httpClient)).toHaveLength(1);
    });

    it('never writes the no-choice sentinel up', async () => {
        const { store, httpClient } = buildStore({ locale: 'auto', colorMode: 'system' });

        store.accessToken.value = 'abc';
        await store.resolve();
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        expect(preferenceRequests(httpClient)).toHaveLength(0);
    });

    it('writes a change onto the user and coalesces a rapid toggle', async () => {
        const {
            store,
            httpClient,
            locale,
            colorMode,
        } = buildStore({ claims: { locale: 'de' } });

        store.accessToken.value = 'abc';
        await store.resolve();

        locale.value = 'fr';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        let requests = preferenceRequests(httpClient);

        expect(requests).toHaveLength(1);
        expect(requests[0].method).toEqual('POST');
        expect(pathname(requests[0])).toEqual('/users/user-1');
        expect(requests[0].body).toEqual({ locale: 'fr' });

        // a rapid toggle is one write of what the ref holds at the end
        colorMode.value = 'dark';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY / 2);
        colorMode.value = 'light';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY / 2);
        colorMode.value = 'dark';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        requests = preferenceRequests(httpClient).slice(1);
        expect(requests).toHaveLength(1);
        expect(requests[0].method).toEqual('POST');
        expect(pathname(requests[0])).toEqual('/users/user-1');
        expect(requests[0].body).toEqual({ colorMode: 'dark' });
    });

    it('keeps a change in flight ahead of the value a commit still reports', async () => {
        const {
            store,
            httpClient,
            colorMode,
        } = buildStore({ claims: { color_mode: 'light' } });

        store.accessToken.value = 'abc';
        await store.resolve();
        expect(colorMode.value).toEqual('light');

        colorMode.value = 'dark';

        // `resolve()` shares an in-flight promise and clears it on a 0ms
        // timer, which the fake clock holds: one tick lets the next call run
        // rather than answer the settled one
        await vi.advanceTimersByTimeAsync(0);

        // a revalidation lands inside the debounce window, still carrying
        // the account's old value: it must not undo the toggle
        store.applyTokenGrantResponse({
            access_token: 'abc',
            token_type: 'Bearer',
            expires_in: 3600,
        });
        await store.resolve();
        expect(colorMode.value).toEqual('dark');

        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        const requests = preferenceRequests(httpClient);

        expect(requests).toHaveLength(1);
        expect(pathname(requests[0])).toEqual('/users/user-1');
        expect(requests[0].body).toEqual({ colorMode: 'dark' });
    });

    it('does nothing for a change while signed out', async () => {
        const {
            httpClient,
            locale,
            colorMode,
        } = buildStore();

        locale.value = 'fr';
        colorMode.value = 'dark';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        expect(httpClient.requests).toHaveLength(0);
    });

    it('warns once on a failed write and throws nothing', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const { store, locale } = buildStore({
            claims: { locale: 'de' },
            handlers: {
                'POST /users/:id': () => {
                    throw new Error('boom');
                },
            },
        });

        store.accessToken.value = 'abc';
        await store.resolve();

        locale.value = 'fr';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0][0]).toContain('locale');
        expect(locale.value).toEqual('fr');
    });

    it('does not repeat a bootstrap the account refused on the next commit', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const { store, httpClient } = buildStore({
            locale: 'fr',
            handlers: {
                'POST /users/:id': () => {
                    throw new Error('forbidden');
                },
            },
        });

        store.accessToken.value = 'abc';
        await store.resolve();
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        expect(preferenceRequests(httpClient)).toHaveLength(1);
        expect(warn).toHaveBeenCalledTimes(1);

        // the cookie-mode consoles commit on every navigation: the same
        // doomed POST must not fire again
        store.applyTokenGrantResponse({
            access_token: 'abc',
            token_type: 'Bearer',
            expires_in: 3600,
        });
        await store.resolve();
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        expect(preferenceRequests(httpClient)).toHaveLength(1);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('clears the account value when a preference goes back to its sentinel', async () => {
        let claims : Record<string, string> = { locale: 'de' };
        const {
            store,
            httpClient,
            locale,
        } = buildStore({
            handlers: {
                'POST /token/introspect': () => ({
                    active: true,
                    exp: 9999999999,
                    sub: 'user-1',
                    sub_kind: 'user',
                    name: 'admin',
                    realm_id: 'realm-1',
                    realm_name: 'master',
                    permissions: [],
                    ...claims,
                }),
            },
        });

        store.accessToken.value = 'abc';
        await store.resolve();

        locale.value = 'auto';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        const requests = preferenceRequests(httpClient);

        expect(requests).toHaveLength(1);
        expect(requests[0].method).toEqual('POST');
        expect(pathname(requests[0])).toEqual('/users/user-1');
        expect(requests[0].body).toEqual({ locale: null });

        // the account now reports nothing, and a later commit leaves the
        // sentinel alone rather than bootstrapping it back up
        claims = {};
        store.applyTokenGrantResponse({
            access_token: 'abc',
            token_type: 'Bearer',
            expires_in: 3600,
        });
        await store.resolve();
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        expect(preferenceRequests(httpClient)).toHaveLength(1);
        expect(locale.value).toEqual('auto');
    });

    it('drops a pending change and seeds the new account when the subject changes', async () => {
        let sub = 'user-1';
        let claims : Record<string, string> = { color_mode: 'light' };
        const {
            store,
            httpClient,
            colorMode,
        } = buildStore({
            handlers: {
                'POST /token/introspect': () => ({
                    active: true,
                    exp: 9999999999,
                    sub,
                    sub_kind: 'user',
                    name: sub,
                    realm_id: 'realm-1',
                    realm_name: 'master',
                    permissions: [],
                    ...claims,
                }),
            },
        });

        store.accessToken.value = 'abc';
        await store.resolve();
        expect(colorMode.value).toEqual('light');

        // user-1 toggles; before the debounce runs out, another tab has
        // signed the shared console session in as user-2 (the 0ms tick lets
        // the shared resolve() promise clear so the next call really runs)
        colorMode.value = 'dark';
        await vi.advanceTimersByTimeAsync(0);
        sub = 'user-2';
        claims = { color_mode: 'light' };
        store.applyTokenGrantResponse({
            access_token: 'abc',
            token_type: 'Bearer',
            expires_in: 3600,
        });
        await store.resolve();

        // user-2's own value is seeded rather than skipped behind user-1's
        // pending change, and that change is never written onto user-2
        expect(colorMode.value).toEqual('light');
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);
        expect(preferenceRequests(httpClient)).toHaveLength(0);

        // a change user-2 makes goes up for user-2
        colorMode.value = 'dark';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        const requests = preferenceRequests(httpClient);

        expect(requests).toHaveLength(1);
        expect(pathname(requests[0])).toEqual('/users/user-2');
        expect(requests[0].body).toEqual({ colorMode: 'dark' });
    });

    it('keeps a write of the previous subject from touching the new one', async () => {
        let sub = 'user-1';
        let release : () => void = () => undefined;
        const {
            store,
            httpClient,
            locale,
        } = buildStore({
            handlers: {
                'POST /token/introspect': () => ({
                    active: true,
                    exp: 9999999999,
                    sub,
                    sub_kind: 'user',
                    name: sub,
                    realm_id: 'realm-1',
                    realm_name: 'master',
                    permissions: [],
                    ...(sub === 'user-2' ? { locale: 'de' } : {}),
                }),
                'POST /users/:id': (request) => new Promise((resolve) => {
                    release = () => resolve({
                        data: { id: request.params.id, ...(request.body as Record<string, unknown>) },
                        meta: {},
                    });
                }),
            },
        });

        store.accessToken.value = 'abc';
        await store.resolve();

        // user-1's change is in flight (the POST has not answered yet)
        locale.value = 'fr';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);
        expect(preferenceRequests(httpClient)).toHaveLength(1);

        sub = 'user-2';
        store.applyTokenGrantResponse({
            access_token: 'abc',
            token_type: 'Bearer',
            expires_in: 3600,
        });
        await store.resolve();

        // user-2's seed is not skipped behind user-1's in-flight write
        expect(locale.value).toEqual('de');

        // ... and its completion does not make 'fr' the value user-2 holds:
        // a change back to it is still written for user-2
        release();
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);
        expect(preferenceRequests(httpClient)).toHaveLength(1);

        locale.value = 'fr';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        const requests = preferenceRequests(httpClient).slice(1);

        expect(requests).toHaveLength(1);
        expect(pathname(requests[0])).toEqual('/users/user-2');
        expect(requests[0].body).toEqual({ locale: 'fr' });
    });
    it('applies a saved user record to the refs without writing it back, and writes a later switch', async () => {
        const {
            store,
            httpClient,
            locale,
            colorMode,
        } = buildStore({ claims: { locale: 'de', color_mode: 'dark' } });

        store.accessToken.value = 'abc';
        await store.resolve();

        // the account console's profile form saved a new locale and cleared
        // the color mode: the response omits a cleared preference
        store.setUser({
            id: 'user-1',
            name: 'admin',
            displayName: null,
            email: 'admin@example.com',
            locale: 'fr',
        }, { saved: true });

        expect(locale.value).toEqual('fr');
        expect(colorMode.value).toEqual('system');

        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        expect(preferenceRequests(httpClient)).toHaveLength(0);

        // switching back to the value the account held before is a change
        locale.value = 'de';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        const requests = preferenceRequests(httpClient);

        expect(requests).toHaveLength(1);
        expect(requests[0].body).toEqual({ locale: 'de' });
    });

    it('leaves the refs alone for a user record without preferences', async () => {
        const { store, locale } = buildStore({ claims: { locale: 'de' } });

        store.accessToken.value = 'abc';
        await store.resolve();

        store.setUser({
            id: 'user-1',
            name: 'admin',
            displayName: null,
            email: 'admin@example.com',
        });

        expect(locale.value).toEqual('de');
    });

    it('authenticates a write with the access token held when it runs', async () => {
        const releases : (() => void)[] = [];
        const {
            store,
            httpClient,
            locale,
        } = buildStore({
            claims: { locale: 'de' },
            handlers: {
                'POST /users/:id': (request) => new Promise((resolve) => {
                    releases.push(() => resolve({ data: { id: request.params.id }, meta: {} }));
                }),
            },
        });

        store.accessToken.value = 'abc';
        await store.resolve();

        locale.value = 'fr';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        // queued behind the first write, which has not answered yet
        locale.value = 'es';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        store.applyTokenGrantResponse({
            access_token: 'def',
            token_type: 'Bearer',
            expires_in: 3600,
        });

        releases[0]();
        await vi.advanceTimersByTimeAsync(0);

        expect(preferenceRequests(httpClient).map(authorization)).toEqual([
            'Bearer abc',
            'Bearer def',
        ]);
    });

    it('sends no authorization header for a cookie session', async () => {
        const { store, httpClient } = buildStore({
            locale: 'fr',
            cookieSession: true,
            handlers: { 'GET /sessions/@me/introspect': () => INTROSPECTION },
        });

        await store.resolve();
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        const requests = preferenceRequests(httpClient);

        expect(requests).toHaveLength(1);
        expect(authorization(requests[0])).toBeNull();
    });

    it('drops a queued write once its user signed out', async () => {
        const releases : (() => void)[] = [];
        const {
            store,
            httpClient,
            locale,
        } = buildStore({
            claims: { locale: 'de' },
            handlers: {
                'POST /users/:id': (request) => new Promise((resolve) => {
                    releases.push(() => resolve({ data: { id: request.params.id }, meta: {} }));
                }),
            },
        });

        store.accessToken.value = 'abc';
        await store.resolve();

        locale.value = 'fr';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);
        locale.value = 'es';
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        await store.logout();
        releases[0]();
        await vi.advanceTimersByTimeAsync(WRITE_DELAY);

        expect(preferenceRequests(httpClient)).toHaveLength(1);
    });
});
