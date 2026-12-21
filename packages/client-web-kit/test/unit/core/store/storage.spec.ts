/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CookieName } from '@authup/core-http-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { FakeHandler } from '@authup/core-http-kit/testing';
import { createPinia } from 'pinia';
import type { Pinia } from 'pinia';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { createApp, h } from 'vue';
import {
    STORE_ID,
    StoreAuthStatus,
    injectStore,
    installStore,
} from '../../../../src/core/store/index.ts';
import { buildAuthorizationCatalog } from '../../../utils/authorization.ts';

const STORED_USER = {
    id: 'user-1',
    name: 'old-name',
    displayName: 'Old Name',
    email: 'old@example.com',
};

const TOKEN_SEED = {
    [CookieName.ACCESS_TOKEN]: 'at-0',
    [CookieName.REFRESH_TOKEN]: 'rt-0',
};

const CREDENTIALS = { name: 'admin', password: 'start123' };

type BuildAppOptions = {
    ssr?: boolean,
    seed?: Record<string, unknown>,
    cookiePrefix?: string,
    cookiePath?: string,
    pinia?: Pinia,
    onHydrated?: (callback: () => void) => void,
    handlers?: Record<string, FakeHandler>,
};

function buildApp(options: BuildAppOptions = {}) {
    const jar = new Map<string, unknown>(Object.entries(options.seed ?? {}));
    const cookieCalls : string[] = [];

    const httpClient = createFakeClient({
        handlers: {
            'POST /token': () => ({
                access_token: 'at-1',
                token_type: 'Bearer',
                expires_in: 3600,
                refresh_token: 'rt-1',
                id_token: 'idt-1',
            }),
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
            'GET /authorization': () => buildAuthorizationCatalog(),
            'POST /authorization/check': () => [],
            'POST /token/revoke': () => ({}),
            ...options.handlers,
        },
    });

    const pinia = options.pinia ?? createPinia();
    const app = createApp({ render: () => h('div') });

    app.use(pinia);

    installStore(app, {
        httpClient,
        pinia,
        ssr: options.ssr,
        cookiePrefix: options.cookiePrefix,
        cookiePath: options.cookiePath,
        onHydrated: options.onHydrated,
        cookieGet: (key) => {
            cookieCalls.push(`get ${key}`);

            return jar.get(key);
        },
        cookieSet: (key, value) => {
            cookieCalls.push(`set ${key}`);
            jar.set(key, value);
        },
        cookieUnset: (key) => {
            cookieCalls.push(`unset ${key}`);
            jar.delete(key);
        },
    });

    return {
        app,
        store: injectStore(pinia, app),
        jar,
        cookieCalls,
    };
}

function setLocal(entries: Record<string, unknown>) {
    for (const [key, value] of Object.entries(entries)) {
        window.localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    }
}

function localKeys() : string[] {
    return Object.keys(window.localStorage).sort();
}

async function withoutLocalStorage(fn: () => Promise<void>) {
    const descriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');

    Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get: () => {
            throw new Error('The operation is insecure.');
        },
    });

    try {
        await fn();
    } finally {
        if (descriptor) {
            Object.defineProperty(window, 'localStorage', descriptor);
        } else {
            Reflect.deleteProperty(window, 'localStorage');
        }
    }
}

const tick = (ms: number = 0) => new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
});

describe('core/store (storage)', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    describe('with ssr', () => {
        it('keeps the tokens and the management realm in cookies, the id token and the user in the local storage', async () => {
            const { store, jar } = buildApp();

            await store.login(CREDENTIALS);

            expect(jar.keys().toArray().sort()).toEqual([
                CookieName.ACCESS_TOKEN,
                CookieName.ACCESS_TOKEN_EXPIRE_DATE,
                CookieName.REALM_MANAGEMENT,
                CookieName.REFRESH_TOKEN,
            ]);
            expect(localKeys()).toEqual(['authup.id_token', 'authup.user']);
            expect(window.localStorage.getItem('authup.id_token')).toEqual('"idt-1"');
        });

        it('hydrates the id token from the local storage', () => {
            setLocal({ 'authup.id_token': 'idt-0' });

            const { store } = buildApp({ seed: TOKEN_SEED });

            expect(store.idToken).toEqual('idt-0');
        });

        it('reads what the browser alone holds after a server render read the cookies', () => {
            setLocal({ 'authup.id_token': 'idt-0' });

            // the payload of a render that found no session
            const pinia = createPinia();

            pinia.state.value[STORE_ID] = {
                cookiesRead: true,
                accessToken: null,
                refreshToken: null,
                idToken: null,
            };

            const { store } = buildApp({ seed: TOKEN_SEED, pinia });

            expect(store.accessToken).toBeNull();
            expect(store.idToken).toEqual('idt-0');
        });

        it('leaves an id token cookie of an older version alone', () => {
            const { store, jar } = buildApp({ seed: { ...TOKEN_SEED, [CookieName.ID_TOKEN]: 'cookie-idt' } });

            expect(store.idToken).toBeNull();
            expect(jar.get(CookieName.ID_TOKEN)).toEqual('cookie-idt');
        });

        it('shows the stored user only once the app has mounted', () => {
            setLocal({ 'authup.user': STORED_USER });

            const { app, store } = buildApp({ seed: TOKEN_SEED });

            expect(store.user).toBeNull();

            app.mount(document.createElement('div'));

            expect(store.user).toEqual(STORED_USER);
            // the realm is not stored, so the session is not complete yet
            expect(store.status).toEqual(StoreAuthStatus.RESTORING);

            app.unmount();
        });

        it('leaves the moment to the host that knows when its markup is hydrated', () => {
            setLocal({ 'authup.user': STORED_USER });

            let hydrated : (() => void) | undefined;

            const { app, store } = buildApp({
                seed: TOKEN_SEED,
                onHydrated: (callback) => {
                    hydrated = callback;
                },
            });

            app.mount(document.createElement('div'));

            expect(store.user).toBeNull();

            hydrated?.();

            expect(store.user).toEqual(STORED_USER);

            app.unmount();
        });

        it('shows no stored user once the session was resolved or ended before the mount', async () => {
            setLocal({ 'authup.user': STORED_USER });

            const { app, store } = buildApp({ seed: TOKEN_SEED });

            await store.logout();

            app.mount(document.createElement('div'));

            expect(store.user).toBeNull();

            app.unmount();
        });
    });

    describe('without ssr', () => {
        it('neither reads nor writes a cookie', async () => {
            const { store, cookieCalls } = buildApp({ ssr: false, seed: TOKEN_SEED });

            expect(store.accessToken).toBeNull();

            await store.login(CREDENTIALS);
            await store.resolve();
            await store.logout();

            expect(cookieCalls).toEqual([]);
        });

        it('hydrates the session another install stored', async () => {
            const first = buildApp({ ssr: false });

            await first.store.login(CREDENTIALS);

            expect(localKeys()).toEqual([
                'authup.access_token',
                'authup.access_token_expire_date',
                'authup.id_token',
                'authup.realm_management',
                'authup.refresh_token',
                'authup.user',
            ]);

            const { store } = buildApp({ ssr: false });

            expect(store.accessToken).toEqual('at-1');
            expect(store.refreshToken).toEqual('rt-1');
            expect(store.idToken).toEqual('idt-1');
            expect(store.accessTokenExpireDate).toEqual(first.store.accessTokenExpireDate);
            expect(store.realmManagement).toEqual(first.store.realmManagement);
            expect(store.status).toEqual(StoreAuthStatus.RESTORING);
        });

        it.each([
            ['past', '2000-01-01T00:00:00.000Z'],
            ['unreadable', 'never'],
        ])('drops an access token whose stored expire date is %s', (_label, expireDate) => {
            setLocal({
                'authup.access_token': 'at-0',
                'authup.access_token_expire_date': expireDate,
                'authup.refresh_token': 'rt-0',
            });

            const { store } = buildApp({ ssr: false });

            expect(store.accessToken).toBeNull();
            expect(store.accessTokenExpireDate).toBeNull();
            expect(store.refreshToken).toEqual('rt-0');
            expect(store.status).toEqual(StoreAuthStatus.RESTORING);
            expect(localKeys()).toEqual(['authup.refresh_token']);
        });

        it('reads a malformed management realm as none', () => {
            setLocal({ 'authup.refresh_token': 'rt-0', 'authup.realm_management': '{"id":' });

            const { store } = buildApp({ ssr: false });

            expect(store.realmManagement).toBeNull();
        });

        it('shows the stored user at install', () => {
            setLocal({ 'authup.refresh_token': 'rt-0', 'authup.user': STORED_USER });

            const { store } = buildApp({ ssr: false });

            expect(store.user).toEqual(STORED_USER);
        });

        it('ends the session when another tab removes the stored refresh token', async () => {
            const { app, store } = buildApp({ ssr: false });

            await store.login(CREDENTIALS);

            // a settled resolve() is shared for one more macrotask
            await tick();

            window.localStorage.removeItem('authup.refresh_token');
            window.dispatchEvent(new StorageEvent('storage', { key: 'authup.user' }));

            await tick(10);

            expect(store.status).toEqual(StoreAuthStatus.AUTHENTICATED);

            window.dispatchEvent(new StorageEvent('storage', { key: 'authup.refresh_token' }));

            await tick(10);

            expect(store.status).toEqual(StoreAuthStatus.UNAUTHENTICATED);

            app.unmount();
        });
    });

    describe('a login in another tab', () => {
        function buildToken(sub: string) : string {
            const encode = (value: unknown) => btoa(JSON.stringify(value))
                .replace(/=+$/, '')
                .replace(/\+/g, '-')
                .replace(/\//g, '_');

            return `${encode({ alg: 'none' })}.${encode({ sub })}.sig`;
        }

        const foreignToken = buildToken('user-2');

        // Mounted, so that unmount removes its window listeners: a store left
        // listening would act on the next test's storage events.
        function mounted<T extends { app: ReturnType<typeof buildApp>['app'] }>(built: T) : T {
            built.app.mount(document.createElement('div'));

            return built;
        }

        const handlers : Record<string, FakeHandler> = {
            'POST /token/introspect': (request) => {
                const { token } = request.body as Record<string, string>;
                const sub = token === foreignToken ? 'user-2' : 'user-1';

                return {
                    active: true,
                    exp: 9999999999,
                    sub,
                    sub_kind: 'user',
                    name: sub,
                    realm_id: 'realm-1',
                    realm_name: 'master',
                    permissions: [],
                };
            },
        };

        it('is picked up by a page holding no session', async () => {
            const { app, store } = mounted(buildApp({ ssr: false }));

            await store.resolve();
            await tick();

            expect(store.status).toEqual(StoreAuthStatus.UNAUTHENTICATED);

            const other = mounted(buildApp({ ssr: false }));

            await other.store.login(CREDENTIALS);

            window.dispatchEvent(new StorageEvent('storage', { key: 'authup.refresh_token' }));

            await tick(10);

            expect(store.status).toEqual(StoreAuthStatus.AUTHENTICATED);
            expect(store.accessToken).toEqual('at-1');
            expect(store.refreshToken).toEqual('rt-1');
            expect(store.idToken).toEqual('idt-1');
            expect(store.user).toMatchObject({ id: 'user-1' });

            app.unmount();
            other.app.unmount();
        });

        it('replaces the session of another user this page still holds', async () => {
            const { app, store } = mounted(buildApp({ ssr: false, handlers }));

            await store.login(CREDENTIALS);
            await tick();

            expect(store.user).toMatchObject({ id: 'user-1' });

            setLocal({
                'authup.access_token': foreignToken,
                'authup.access_token_expire_date': new Date(Date.now() + 3_600_000).toISOString(),
                'authup.refresh_token': 'rt-2',
                'authup.id_token': 'idt-2',
            });

            window.dispatchEvent(new StorageEvent('storage', { key: 'authup.refresh_token' }));

            await tick(10);

            expect(store.status).toEqual(StoreAuthStatus.AUTHENTICATED);
            expect(store.user).toMatchObject({ id: 'user-2' });
            expect(store.accessToken).toEqual(foreignToken);
            expect(store.refreshToken).toEqual('rt-2');
            expect(store.idToken).toEqual('idt-2');

            app.unmount();
        });

        it.each([
            ['', false],
            [' and keeps the new grant when its validation fails once', true],
        ])('exchanges the stored refresh token of another user whose access token lapsed%s', async (_label, failOnce) => {
            const renewed = buildToken('user-2');
            const revoked : string[] = [];
            let introspectionDown = failOnce;

            const { app, store } = mounted(buildApp({
                ssr: false,
                handlers: {
                    ...handlers,
                    'POST /token': (request) => {
                        const body = request.body as Record<string, string>;

                        if (body.refresh_token === 'rt-2') {
                            return {
                                access_token: `${renewed}x`,
                                token_type: 'Bearer',
                                expires_in: 3600,
                                refresh_token: 'rt-3',
                            };
                        }

                        return {
                            access_token: 'at-1',
                            token_type: 'Bearer',
                            expires_in: 3600,
                            refresh_token: 'rt-1',
                            id_token: 'idt-1',
                        };
                    },
                    'POST /token/introspect': (request) => {
                        const { token } = request.body as Record<string, string>;
                        const sub = token.startsWith(renewed) ? 'user-2' : 'user-1';

                        if (sub === 'user-2' && introspectionDown) {
                            introspectionDown = false;

                            throw Object.assign(new Error('Service Unavailable'), { response: { status: 503, data: {} } });
                        }

                        return {
                            active: token !== foreignToken,
                            exp: 9999999999,
                            sub,
                            sub_kind: 'user',
                            name: sub,
                            realm_id: 'realm-1',
                            realm_name: 'master',
                            permissions: [],
                        };
                    },
                    'POST /token/revoke': (request) => {
                        revoked.push((request.body as Record<string, string>).token);

                        return {};
                    },
                },
            }));

            await store.login(CREDENTIALS);
            await tick();

            expect(store.idToken).toEqual('idt-1');
            window.localStorage.removeItem('authup.id_token');

            setLocal({
                'authup.access_token': foreignToken,
                'authup.access_token_expire_date': new Date(Date.now() - 1000).toISOString(),
                'authup.refresh_token': 'rt-2',
            });

            window.dispatchEvent(new StorageEvent('storage', { key: 'authup.refresh_token' }));

            await tick(10);

            if (failOnce) {
                // the rotated grant is kept, under no identity, for the next resolve
                expect(store.user).toBeNull();
                expect(store.refreshToken).toEqual('rt-3');
                expect(window.localStorage.getItem('authup.refresh_token')).toContain('rt-3');

                await store.resolve();
            }

            expect(store.user).toMatchObject({ id: 'user-2' });
            expect(store.refreshToken).toEqual('rt-3');
            // the previous user's id token is not kept for another subject
            expect(store.idToken).toBeNull();
            expect(window.localStorage.getItem('authup.refresh_token')).toContain('rt-3');
            expect(revoked).not.toContain('rt-2');
            expect(revoked).not.toContain('rt-3');

            app.unmount();
        });
    });

    describe('stored user', () => {
        it('replaces the stored user with the token subject on resolve, even under the same id', async () => {
            setLocal({
                'authup.refresh_token': 'rt-0', 
                'authup.access_token': 'at-0', 
                'authup.user': STORED_USER, 
            });

            const { store } = buildApp({ ssr: false });

            await store.resolve();

            expect(store.user).toMatchObject({ id: 'user-1', name: 'new-name' });
            expect(store.status).toEqual(StoreAuthStatus.AUTHENTICATED);
            expect(JSON.parse(window.localStorage.getItem('authup.user') ?? '{}')).toMatchObject({ name: 'new-name' });
        });

        it('removes the stored user at install when no token is stored, and on logout', async () => {
            setLocal({ 'authup.user': STORED_USER });

            const { store } = buildApp();

            expect(window.localStorage.getItem('authup.user')).toBeNull();

            await store.login(CREDENTIALS);

            expect(window.localStorage.getItem('authup.user')).not.toBeNull();

            await store.logout();

            expect(window.localStorage.getItem('authup.user')).toBeNull();
        });

        it('ignores a malformed entry', () => {
            setLocal({ 'authup.refresh_token': 'rt-0', 'authup.user': '{"id":' });

            const { store } = buildApp({ ssr: false });

            expect(store.user).toBeNull();
        });
    });

    describe('keys', () => {
        it('carries the cookie prefix and a cookie path other than the root', async () => {
            const { store } = buildApp({
                ssr: false,
                cookiePrefix: 'app_',
                cookiePath: '/ui/',
            });

            await store.login(CREDENTIALS);

            expect(localKeys()).toEqual([
                'app_authup:/ui.access_token',
                'app_authup:/ui.access_token_expire_date',
                'app_authup:/ui.id_token',
                'app_authup:/ui.realm_management',
                'app_authup:/ui.refresh_token',
                'app_authup:/ui.user',
            ]);
        });

        it('reads nothing stored under another prefix or path', () => {
            setLocal({ 'authup.refresh_token': 'rt-0', 'app_authup.refresh_token': 'rt-1' });

            const { store } = buildApp({ ssr: false, cookiePath: '/ui' });

            expect(store.refreshToken).toBeNull();
        });
    });

    describe('without a local storage', () => {
        it('keeps everything but the user in cookies and hydrates from them', async () => {
            await withoutLocalStorage(async () => {
                const first = buildApp({ ssr: false });

                await first.store.login(CREDENTIALS);

                expect(first.jar.keys().toArray().sort()).toEqual([
                    CookieName.ACCESS_TOKEN,
                    CookieName.ACCESS_TOKEN_EXPIRE_DATE,
                    CookieName.ID_TOKEN,
                    CookieName.REALM_MANAGEMENT,
                    CookieName.REFRESH_TOKEN,
                ]);

                const { store } = buildApp({ ssr: false, seed: Object.fromEntries(first.jar) });

                expect(store.accessToken).toEqual('at-1');
                expect(store.refreshToken).toEqual('rt-1');
                expect(store.idToken).toEqual('idt-1');
            });
        });

        it('keeps the id token cookie with ssr', async () => {
            await withoutLocalStorage(async () => {
                const { store, jar } = buildApp({ seed: { ...TOKEN_SEED, [CookieName.ID_TOKEN]: 'cookie-idt' } });

                expect(store.idToken).toEqual('cookie-idt');
                expect(jar.get(CookieName.ID_TOKEN)).toEqual('cookie-idt');
            });
        });
    });
});
