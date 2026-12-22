/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    StoreAuthStatus,
    clearAuthorizationRequest,
    loadAuthorizationRequest,
    provideStoreFactory,
    saveAuthorizationRequest,
} from '@authup/client-web-kit';
import type { RouteLocationNormalized } from 'vue-router';
import { createApp, ref } from 'vue';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { NuxtApp } from '#app';
import { RoutingInterceptor } from '../../src/runtime/helpers';
import { RouteMetaKey } from '../../src/runtime/constants';

type StoreStub = {
    resolve: ReturnType<typeof vi.fn>,
    logout: ReturnType<typeof vi.fn>,
    exchangeAuthorizationCode: ReturnType<typeof vi.fn>,
    permissionEvaluator: { preEvaluateOneOf: ReturnType<typeof vi.fn> }
};

function createRoute(input: Partial<RouteLocationNormalized> & { path: string }) {
    return {
        query: {},
        hash: '',
        matched: [{ meta: {} }],
        fullPath: input.path,
        ...input,
    } as unknown as RouteLocationNormalized;
}

class ServerRoutingInterceptor extends RoutingInterceptor {
    protected override isServer() : boolean {
        return true;
    }
}

type InterceptorOptions = {
    server?: boolean,
    status?: StoreAuthStatus
};

function createInterceptor(overrides: Partial<StoreStub> = {}, options: InterceptorOptions = {}) {
    const store = {
        status: ref(options.status ?? StoreAuthStatus.AUTHENTICATED),
        userId: ref('user-1'),
        resolve: vi.fn(async () => {}),
        logout: vi.fn(async () => {}),
        exchangeAuthorizationCode: vi.fn(async () => {}),
        permissionEvaluator: { preEvaluateOneOf: vi.fn(async () => {}) },
        ...overrides,
    };

    const vueApp = createApp({});

    provideStoreFactory((() => store) as never, vueApp);

    const nuxtApp = {
        vueApp,
        $pinia: undefined,
        $config: { public: { authup: {} } },
    } as unknown as NuxtApp;

    const interceptor = options.server ?
        new ServerRoutingInterceptor(nuxtApp) :
        new RoutingInterceptor(nuxtApp);

    return { interceptor, store };
}

// The saved request carries no destination: the destination comes off the
// callback URL, so these cases must land where the URL says.
describe('RoutingInterceptor', () => {
    describe('post-exchange destination', () => {
        beforeEach(() => {
            const storage = new Map<string, string>();

            vi.stubGlobal('sessionStorage', {
                getItem: (key: string) => storage.get(key) ?? null,
                setItem: (key: string, value: string) => storage.set(key, value),
                removeItem: (key: string) => storage.delete(key),
            });

            saveAuthorizationRequest({
                state: 'the-state',
                code_verifier: 'the-verifier',
                redirect_uri: 'http://app.test/login/callback',
                client_id: 'the-client',
                realm_id: 'the-realm',
            });
        });

        afterEach(() => {
            vi.unstubAllGlobals();
        });

        it('should drop a code when no request was saved', async () => {
            const { interceptor, store } = createInterceptor();

            clearAuthorizationRequest();

            const result = await interceptor.execute(
                createRoute({
                    path: '/login/callback',
                    query: {
                        code: 'the-code',
                        state: 'the-state',
                        redirect: '/users',
                    },
                }),
                createRoute({ path: '/' }),
            );

            expect(store.exchangeAuthorizationCode).not.toHaveBeenCalled();
            expect(result?.path).toEqual('/login/callback');
            expect(result?.query).toEqual({});
        });

        it('should leave a code to a route that handles it itself', async () => {
            const { interceptor, store } = createInterceptor();

            const result = await interceptor.execute(
                createRoute({
                    path: '/admin/clients/test/callback',
                    query: { code: 'the-code', state: 'another-state' },
                    matched: [{ meta: { [RouteMetaKey.IGNORE_AUTHORIZATION_CODE]: true } }] as never,
                }),
                createRoute({ path: '/' }),
            );

            expect(store.exchangeAuthorizationCode).not.toHaveBeenCalled();
            expect(loadAuthorizationRequest()?.state).toEqual('the-state');
            expect(result).toBeUndefined();
        });

        it('should land on the destination carried by the callback query', async () => {
            const { interceptor, store } = createInterceptor();

            const result = await interceptor.execute(
                createRoute({
                    path: '/login/callback',
                    query: {
                        code: 'the-code',
                        state: 'the-state',
                        redirect: '/users',
                    },
                }),
                createRoute({ path: '/' }),
            );

            expect(store.exchangeAuthorizationCode).toHaveBeenCalled();
            expect(result?.path).toEqual('/users');
        });

        it('should carry the destination query and hash', async () => {
            const { interceptor } = createInterceptor();

            const result = await interceptor.execute(
                createRoute({
                    path: '/login/callback',
                    query: {
                        code: 'the-code',
                        state: 'the-state',
                        redirect: '/users?page=2#row-7',
                    },
                }),
                createRoute({ path: '/' }),
            );

            expect(result?.path).toEqual('/users');
            expect(result?.query).toEqual({ page: '2' });
            expect(result?.hash).toEqual('#row-7');
        });

        it('should keep repeated destination query keys as a list', async () => {
            const { interceptor } = createInterceptor();

            const result = await interceptor.execute(
                createRoute({
                    path: '/login/callback',
                    query: {
                        code: 'the-code',
                        state: 'the-state',
                        redirect: '/users?tag=a&tag=b',
                    },
                }),
                createRoute({ path: '/' }),
            );

            expect(result?.query).toEqual({ tag: ['a', 'b'] });
        });

        // The destination now arrives as URL input rather than from
        // same-origin storage, so a crafted authorize request could shape it.
        // Anything that is not a site-relative path is dropped rather than
        // reduced to its path: an attacker-chosen path is no better than an
        // attacker-chosen host.
        it.each([
            'https://evil.test/steal',
            '//evil.test/steal',
            // The WHATWG parser reads `\` as `/` under a special scheme, so
            // these declare an authority just as `//` does and a
            // startsWith('//') guard lets them through.
            '/\\evil.test/steal',
            '/\\\\evil.test/steal',
            '//\\evil.test/steal',
            // eslint-disable-next-line no-script-url
            'javascript:alert(1)',
        ])('should ignore the destination %s', async (redirect) => {
            const { interceptor } = createInterceptor();

            const result = await interceptor.execute(
                createRoute({
                    path: '/login/callback',
                    query: { code: 'the-code', redirect },
                }),
                createRoute({ path: '/' }),
            );

            expect(result?.path).toEqual('/login/callback');
            expect(result?.query).toEqual({});
        });

        it('should strip the oauth2 params when no destination was carried', async () => {
            const { interceptor } = createInterceptor();

            const result = await interceptor.execute(
                createRoute({
                    path: '/login/callback',
                    query: {
                        code: 'the-code',
                        state: 'the-state',
                        keep: 'me',
                    },
                }),
                createRoute({ path: '/' }),
            );

            expect(result?.path).toEqual('/login/callback');
            expect(result?.query).toEqual({ keep: 'me' });
        });

        it('should strip the destination param on a failed exchange', async () => {
            const { interceptor } = createInterceptor({
                exchangeAuthorizationCode: vi.fn(async () => {
                    throw new Error('the code is spent');
                }),
            });

            const result = await interceptor.execute(
                createRoute({
                    path: '/login/callback',
                    query: { code: 'the-code', redirect: '/users' },
                }),
                createRoute({ path: '/' }),
            );

            // Leaving `redirect` on the URL would strand the user on the
            // callback route with a dead param and no way forward.
            expect(result?.query).toEqual({});
        });
    });

    describe('login bounce', () => {
        it('should carry the attempted route as the redirect param', async () => {
            const { interceptor } = createInterceptor({
                resolve: vi.fn(async () => {
                    throw new Error('no session');
                }),
            });

            const result = await interceptor.execute(
                createRoute({ path: '/users', fullPath: '/users?page=2' }),
                createRoute({ path: '/' }),
            );

            expect(result?.path).toEqual('/login');
            expect(result?.query).toEqual({ redirect: '/users?page=2' });
        });
    });

    describe('outage', () => {
        const unavailable = () => vi.fn(async () => {
            throw Object.assign(new Error('unavailable'), { response: { status: 503, data: {} } });
        });

        it('should let a signed-in visitor through without ending the session', async () => {
            const { interceptor, store } = createInterceptor({ resolve: unavailable() });

            const result = await interceptor.execute(
                createRoute({
                    path: '/users',
                    matched: [{ meta: { [RouteMetaKey.REQUIRE_LOGGED_IN]: true } }],
                } as never),
                createRoute({ path: '/' }),
            );

            expect(result).toBeUndefined();
            expect(store.logout).not.toHaveBeenCalled();
        });

        it('should send a visitor without a session to the login and keep the tokens', async () => {
            const { interceptor, store } = createInterceptor(
                { resolve: unavailable() },
                { status: StoreAuthStatus.RESTORING },
            );

            const result = await interceptor.execute(
                createRoute({
                    path: '/users',
                    matched: [{ meta: { [RouteMetaKey.REQUIRE_LOGGED_IN]: true } }],
                } as never),
                createRoute({ path: '/' }),
            );

            expect(result?.path).toEqual('/login');
            expect(store.logout).not.toHaveBeenCalled();
        });
    });

    describe('permission denial', () => {
        const denied = () => createInterceptor({
            permissionEvaluator: {
                preEvaluateOneOf: vi.fn(async () => {
                    throw new Error('denied');
                }),
            },
        });

        const restricted = (path: string) => createRoute({
            path,
            matched: [{ meta: { [RouteMetaKey.REQUIRE_PERMISSIONS]: ['user_read'] } }],
        } as never);

        // The bug this pins: after a login, `from` is the callback route, and
        // bouncing back to it sent the user through a page whose only job is
        // to forward to the home route. They arrived there with no indication
        // that a permission denial was what moved them.
        it('should not bounce back to a route carrying an authorization code', async () => {
            const { interceptor } = denied();

            const result = await interceptor.execute(
                restricted('/users'),
                createRoute({
                    path: '/login/callback',
                    fullPath: '/login/callback?code=the-code&state=the-state',
                    query: { code: 'the-code', state: 'the-state' },
                }),
            );

            expect(result?.path).not.toContain('code');
            expect(result?.path).toEqual('/');
        });

        // The counterpart: a route the user can still go back to is a better
        // landing than the home route, so the code-carrying check above must
        // stay narrow rather than sending every denial home.
        it('should send a denied user back where they came from', async () => {
            const { interceptor } = denied();

            const result = await interceptor.execute(
                restricted('/users'),
                createRoute({ path: '/roles' }),
            );

            expect(result?.path).toEqual('/roles');
        });

        // vue-router parses a fullPath handed to `path` and keeps only the
        // path, so returning `from.fullPath` used to drop whatever list page
        // and anchor the user was looking at.
        it('should keep the query and hash of the route it returns to', async () => {
            const { interceptor } = denied();

            const result = await interceptor.execute(
                restricted('/users'),
                createRoute({
                    path: '/roles',
                    fullPath: '/roles?page=2#row-7',
                    query: { page: '2' },
                    hash: '#row-7',
                }),
            );

            expect(result?.path).toEqual('/roles');
            expect(result?.query).toEqual({ page: '2' });
            expect(result?.hash).toEqual('#row-7');
        });
    });

    describe('owned permission requirements', () => {
        const route = (requirements: unknown) => createRoute({
            path: '/queries',
            matched: [{ meta: { [RouteMetaKey.REQUIRE_PERMISSIONS]: requirements } }],
        } as never);

        it('should evaluate each owner separately and admit when one passes', async () => {
            const preEvaluateOneOf = vi.fn(async (ctx: { realmId?: string | null }) => {
                if (!ctx.realmId) {
                    throw new Error('denied');
                }
            });
            const { interceptor } = createInterceptor({ permissionEvaluator: { preEvaluateOneOf } });

            const result = await interceptor.execute(
                route([
                    'user_read',
                    { name: 'mtb_query_submit', realmId: 'realm-id' },
                    { name: 'mtb_query_read', realmId: 'realm-id' },
                ]),
                createRoute({ path: '/' }),
            );

            expect(result).toBeUndefined();
            expect(preEvaluateOneOf).toHaveBeenCalledTimes(2);
            expect(preEvaluateOneOf.mock.calls[0]?.[0]).toMatchObject({ name: ['user_read'] });
            expect(preEvaluateOneOf.mock.calls[1]?.[0]).toMatchObject({
                name: ['mtb_query_submit', 'mtb_query_read'],
                realmId: 'realm-id',
            });
        });

        it('should deny when no owner passes', async () => {
            const preEvaluateOneOf = vi.fn(async () => {
                throw new Error('denied');
            });
            const { interceptor } = createInterceptor({ permissionEvaluator: { preEvaluateOneOf } });

            const result = await interceptor.execute(
                route({ name: 'mtb_query_submit', clientId: 'client-id' }),
                createRoute({ path: '/roles' }),
            );

            expect(result?.path).toEqual('/roles');
            expect(preEvaluateOneOf).toHaveBeenCalledWith(expect.objectContaining({
                name: ['mtb_query_submit'],
                clientId: 'client-id',
            }));
        });
    });

    describe('server render while the session restores', () => {
        const loggedInRoute = () => createRoute({
            path: '/users',
            matched: [{ meta: { [RouteMetaKey.REQUIRE_LOGGED_IN]: true } }] as never,
        });

        const loggedOutRoute = () => createRoute({
            path: '/login',
            matched: [{ meta: { [RouteMetaKey.REQUIRE_LOGGED_OUT]: true } }] as never,
        });

        it('should defer a logged-in route to the browser', async () => {
            const { interceptor, store } = createInterceptor({}, {
                server: true,
                status: StoreAuthStatus.RESTORING,
            });

            const result = await interceptor.execute(loggedInRoute(), createRoute({ path: '/' }));

            expect(result).toBeUndefined();
            expect(store.logout).not.toHaveBeenCalled();
        });

        it('should defer a logged-out route to the browser', async () => {
            const { interceptor, store } = createInterceptor({}, {
                server: true,
                status: StoreAuthStatus.RESTORING,
            });

            const result = await interceptor.execute(loggedOutRoute(), createRoute({ path: '/' }));

            expect(result).toBeUndefined();
            expect(store.logout).not.toHaveBeenCalled();
        });

        it('should defer a permission-gated route to the browser', async () => {
            const { interceptor, store } = createInterceptor({}, {
                server: true,
                status: StoreAuthStatus.RESTORING,
            });

            const result = await interceptor.execute(createRoute({
                path: '/users',
                matched: [{ meta: { [RouteMetaKey.REQUIRE_PERMISSIONS]: ['user_read'] } }] as never,
            }), createRoute({ path: '/' }));

            expect(result).toBeUndefined();
            expect(store.permissionEvaluator.preEvaluateOneOf).not.toHaveBeenCalled();
        });

        it('should still bounce a restoring session in the browser', async () => {
            const { interceptor } = createInterceptor({}, { status: StoreAuthStatus.RESTORING });

            const result = await interceptor.execute(loggedInRoute(), createRoute({ path: '/' }));

            expect(result?.path).toEqual('/login');
        });
    });
});
