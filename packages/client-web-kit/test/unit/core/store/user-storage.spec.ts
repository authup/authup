/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CookieName } from '@authup/core-http-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import { createPinia } from 'pinia';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { createApp, h } from 'vue';
import { StoreAuthStatus, injectStore, installStore } from '../../../../src/core/store/index.ts';

const STORAGE_KEY = 'authup.user';

const STORED_USER = {
    id: 'user-1',
    name: 'old-name',
    displayName: 'Old Name',
    email: 'old@example.com',
};

const TOKEN_SEED = {
    [CookieName.ACCESS_TOKEN]: 'at-1',
    [CookieName.REFRESH_TOKEN]: 'rt-1',
};

type BuildAppOptions = {
    seed?: Record<string, string>,
    userStorage?: boolean,
    cookiePrefix?: string,
};

function buildApp(options: BuildAppOptions = {}) {
    const jar = new Map<string, unknown>(Object.entries(options.seed ?? {}));

    const httpClient = createFakeClient({
        handlers: {
            'POST /token/introspect': () => ({
                active: true,
                exp: 9999999999,
                sub: 'user-1',
                sub_kind: 'user',
                name: 'new-name',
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
        userStorage: options.userStorage ?? true,
        cookiePrefix: options.cookiePrefix,
        cookieGet: (key) => jar.get(key),
        cookieSet: (key, value) => {
            jar.set(key, value);
        },
        cookieUnset: (key) => {
            jar.delete(key);
        },
    });

    return injectStore(pinia, app);
}

function readStored(key: string = STORAGE_KEY) {
    const raw = window.localStorage.getItem(key);

    return raw ? JSON.parse(raw) : null;
}

describe('core/store (user storage)', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    it('shows the stored user at install when a token cookie is present', () => {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(STORED_USER));

        const store = buildApp({ seed: TOKEN_SEED });

        expect(store.user).toEqual(STORED_USER);
        // the realm is not stored, so the session is not complete yet
        expect(store.status).toEqual(StoreAuthStatus.RESTORING);
    });

    it('removes the stored user when no token cookie is present', () => {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(STORED_USER));

        const store = buildApp();

        expect(store.user).toBeNull();
        expect(readStored()).toBeNull();
    });

    it('replaces the stored user with the token subject on resolve, even under the same id', async () => {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(STORED_USER));

        const store = buildApp({ seed: TOKEN_SEED });

        await store.resolve();

        expect(store.user).toMatchObject({ id: 'user-1', name: 'new-name' });
        expect(store.status).toEqual(StoreAuthStatus.AUTHENTICATED);
        expect(readStored()).toMatchObject({ id: 'user-1', name: 'new-name' });
    });

    it('removes the stored user on logout', async () => {
        const store = buildApp({ seed: TOKEN_SEED });

        await store.resolve();

        expect(readStored()).toMatchObject({ id: 'user-1' });

        await store.logout();

        expect(readStored()).toBeNull();
    });

    it('stores the user under the cookie prefix', async () => {
        const store = buildApp({
            cookiePrefix: 'app_',
            seed: { [`app_${CookieName.ACCESS_TOKEN}`]: 'at-1' },
        });

        await store.resolve();

        expect(readStored('app_authup.user')).toMatchObject({ id: 'user-1' });
        expect(readStored()).toBeNull();
    });

    it('ignores a malformed entry', () => {
        window.localStorage.setItem(STORAGE_KEY, '{"id":');

        const store = buildApp({ seed: TOKEN_SEED });

        expect(store.user).toBeNull();
    });

    it('goes on without a user when the storage is not available', async () => {
        const descriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');

        Object.defineProperty(window, 'localStorage', {
            configurable: true,
            get: () => {
                throw new Error('The operation is insecure.');
            },
        });

        try {
            const store = buildApp({ seed: TOKEN_SEED });

            expect(store.user).toBeNull();

            await store.resolve();

            expect(store.user).toMatchObject({ id: STORED_USER.id });
        } finally {
            if (descriptor) {
                Object.defineProperty(window, 'localStorage', descriptor);
            } else {
                Reflect.deleteProperty(window, 'localStorage');
            }
        }
    });

    it('neither reads nor writes the storage when the option is off', async () => {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(STORED_USER));

        const store = buildApp({ seed: TOKEN_SEED, userStorage: false });

        expect(store.user).toBeNull();

        await store.resolve();
        await store.logout();

        expect(readStored()).toEqual(STORED_USER);
    });
});
