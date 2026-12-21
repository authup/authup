/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CookieName } from '@authup/core-http-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { createApp, h } from 'vue';
import { StoreAuthStatus, injectStore, installStore } from '../../../../src/core/store/index.ts';

describe('core/store (focus)', () => {
    it('ends a session another tab signed out of when the window gets the focus', async () => {
        const cookies = new Map<string, unknown>([
            [CookieName.ACCESS_TOKEN, 'at-0'],
            [CookieName.REFRESH_TOKEN, 'rt-0'],
        ]);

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
                }),
                'POST /authorization/check': () => [],
                'POST /token/revoke': () => ({}),
            },
        });

        const pinia = createPinia();
        const app = createApp({ render: () => h('div') });

        app.use(pinia);

        installStore(app, {
            httpClient,
            pinia,
            cookieGet: (key) => cookies.get(key),
            cookieSet: (key, value) => {
                cookies.set(key, value);
            },
            cookieUnset: (key) => {
                cookies.delete(key);
            },
        });

        const store = injectStore(pinia, app);

        await store.resolve();

        expect(store.status).toEqual(StoreAuthStatus.AUTHENTICATED);

        // a settled resolve() is shared for one more macrotask
        await new Promise((resolve) => {
            setTimeout(resolve, 0);
        });

        cookies.clear();
        window.dispatchEvent(new Event('focus'));

        await new Promise((resolve) => {
            setTimeout(resolve, 10);
        });

        expect(store.status).toEqual(StoreAuthStatus.UNAUTHENTICATED);

        app.unmount();
    });

    it('takes over a session another tab signed in to when the window gets the focus', async () => {
        const cookies = new Map<string, unknown>();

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
                }),
                'POST /authorization/check': () => [],
            },
        });

        const pinia = createPinia();
        const app = createApp({ render: () => h('div') });

        app.use(pinia);

        installStore(app, {
            httpClient,
            pinia,
            cookieGet: (key) => cookies.get(key),
            cookieSet: (key, value) => {
                cookies.set(key, value);
            },
            cookieUnset: (key) => {
                cookies.delete(key);
            },
        });

        const store = injectStore(pinia, app);

        await store.resolve();

        expect(store.status).toEqual(StoreAuthStatus.UNAUTHENTICATED);

        await new Promise((resolve) => {
            setTimeout(resolve, 0);
        });

        cookies.set(CookieName.ACCESS_TOKEN, 'at-1');
        cookies.set(CookieName.REFRESH_TOKEN, 'rt-1');
        window.dispatchEvent(new Event('focus'));

        await new Promise((resolve) => {
            setTimeout(resolve, 10);
        });

        expect(store.status).toEqual(StoreAuthStatus.AUTHENTICATED);
        expect(store.accessToken).toEqual('at-1');
        expect(store.user).toMatchObject({ id: 'user-1' });

        app.unmount();
    });

    it('ends a session another tab signed out of before the first resolve', async () => {
        const cookies = new Map<string, unknown>([[CookieName.REFRESH_TOKEN, 'rt-0']]);

        const httpClient = createFakeClient({ handlers: { 'POST /token/revoke': () => ({}) } });

        const pinia = createPinia();
        const app = createApp({ render: () => h('div') });

        app.use(pinia);

        installStore(app, {
            httpClient,
            pinia,
            cookieGet: (key) => cookies.get(key),
            cookieSet: (key, value) => {
                cookies.set(key, value);
            },
            cookieUnset: (key) => {
                cookies.delete(key);
            },
        });

        const store = injectStore(pinia, app);

        cookies.clear();

        await store.resolve();

        expect(store.status).toEqual(StoreAuthStatus.UNAUTHENTICATED);
        expect(httpClient.requests.some((request) => new URL(request.url, 'http://localhost').pathname === '/token')).toBe(false);

        app.unmount();
    });
});
