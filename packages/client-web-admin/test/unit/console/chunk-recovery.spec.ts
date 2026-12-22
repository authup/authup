/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RouteRecordRaw, Router } from 'vue-router';
import { createMemoryHistory, createRouter } from 'vue-router';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { installChunkLoadRecovery } from '../../../src/console/chunk-recovery.ts';

function createChunkLoadError() {
    return new TypeError('Failed to fetch dynamically imported module: http://localhost/assets/users-abc123.js');
}

function createStorage() {
    const data = new Map<string, string>();

    return {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => {
            data.set(key, value);
        },
        removeItem: (key: string) => {
            data.delete(key);
        },
    };
}

function dispatchCssPreloadError() {
    const event = new Event('vite:preloadError', { cancelable: true }) as Event & { payload?: Error };

    event.payload = new Error('Unable to preload CSS for http://localhost/assets/styled-abc123.css');

    target.dispatchEvent(event);

    if (!event.defaultPrevented) {
        throw event.payload;
    }
}

/**
 * What vite's preload helper does for a lazy route whose stylesheet fails:
 * it raises `vite:preloadError`, rethrows unless the event was prevented and
 * otherwise loads the chunk anyway.
 */
function createStyledComponent(failures: number, gate?: Promise<void>) {
    let attempts = 0;

    return async () => {
        attempts++;

        const attempt = attempts;

        await gate;

        if (attempt <= failures) {
            dispatchCssPreloadError();
        }

        return { render: () => null };
    };
}

function createDeferred() {
    return Promise.withResolvers<void>();
}

function settle() {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}

function createSuite(options: {
    href?: string,
    cssFailures?: number,
    routes?: RouteRecordRaw[]
} = {}) {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/', component: { render: () => null } },
            { path: '/users', component: () => Promise.reject(createChunkLoadError()) },
            { path: '/roles', component: () => Promise.reject(createChunkLoadError()) },
            { path: '/broken', component: () => Promise.reject(new Error('boom')) },
            { path: '/styled', component: createStyledComponent(options.cssFailures ?? 0) },
            { path: '/plain', component: { render: () => null } },
            ...(options.routes ?? []),
        ],
    });

    const location = {
        href: options.href ?? 'http://localhost/console/admin/roles',
        assign: vi.fn(),
        reload: vi.fn(),
    };
    const storage = createStorage();

    target = new EventTarget();

    const clear = installChunkLoadRecovery(router, {
        storage,
        location,
        target,
    });

    return {
        router,
        location,
        storage,
        clear,
    };
}

async function navigate(router: Router, path: string) {
    await router.push(path).catch(() => undefined);
}

// Each suite installs onto a target of its own: a listener left on the shared
// window by an earlier test would otherwise answer the event too.
let target = new EventTarget();

function dispatchPreloadError() {
    const event = new Event('vite:preloadError', { cancelable: true });

    target.dispatchEvent(event);

    return event;
}

describe('src/chunk-recovery', () => {
    describe('a navigation whose chunk fails to load', () => {
        it('should load the target in full', async () => {
            const { router, location } = createSuite();

            await navigate(router, '/users');

            expect(location.assign).toHaveBeenCalledTimes(1);
            expect(location.assign).toHaveBeenCalledWith('http://localhost/users');
        });

        it('should not load the same target again within one document', async () => {
            const { router, location } = createSuite();

            await navigate(router, '/users');
            await navigate(router, '/users');

            expect(location.assign).toHaveBeenCalledTimes(1);
        });

        it('should still load a different target', async () => {
            const { router, location } = createSuite();

            await navigate(router, '/users');
            await navigate(router, '/roles');

            expect(location.assign).toHaveBeenCalledTimes(2);
            expect(location.assign).toHaveBeenLastCalledWith('http://localhost/roles');
        });

        it('should load the same target again once a mount cleared the marker', async () => {
            const {
                router,
                location,
                clear,
            } = createSuite();

            await navigate(router, '/users');
            clear();
            await navigate(router, '/users');

            expect(location.assign).toHaveBeenCalledTimes(2);
        });

        it('should leave other navigation errors alone', async () => {
            const { router, location } = createSuite();

            await navigate(router, '/broken');

            expect(location.assign).not.toHaveBeenCalled();
        });
    });

    describe('a chunk whose own dependency fails to load', () => {
        it('should prevent the default and reload the document', () => {
            const { location } = createSuite();

            const event = dispatchPreloadError();

            expect(event.defaultPrevented).toBe(true);
            expect(location.reload).toHaveBeenCalledTimes(1);
        });

        it('should not reload the document again within one document', () => {
            const { location } = createSuite();

            dispatchPreloadError();

            const event = dispatchPreloadError();

            expect(event.defaultPrevented).toBe(true);
            expect(location.reload).toHaveBeenCalledTimes(1);
        });

        it('should reload again once a mount cleared the marker', () => {
            const { location, clear } = createSuite();

            dispatchPreloadError();
            clear();
            dispatchPreloadError();

            expect(location.reload).toHaveBeenCalledTimes(2);
        });
    });

    describe('both failures on one target', () => {
        it('should load once when a dependency fails and then the chunk', async () => {
            const { router, location } = createSuite({ href: 'http://localhost/users' });

            dispatchPreloadError();
            await navigate(router, '/users');

            expect(location.reload).toHaveBeenCalledTimes(1);
            expect(location.assign).not.toHaveBeenCalled();
        });

        it('should load once when the chunk fails and then a dependency', async () => {
            const { router, location } = createSuite({ href: 'http://localhost/users' });

            await navigate(router, '/users');
            dispatchPreloadError();

            expect(location.assign).toHaveBeenCalledTimes(1);
            expect(location.reload).not.toHaveBeenCalled();
        });
    });

    describe('a navigation whose stylesheet fails to preload', () => {
        it('should retry the navigation in place when the failure was transient', async () => {
            const { router, location } = createSuite({ cssFailures: 1 });

            await navigate(router, '/styled');
            await settle();

            expect(router.currentRoute.value.path).toEqual('/styled');
            expect(location.assign).not.toHaveBeenCalled();
            expect(location.reload).not.toHaveBeenCalled();
        });

        it('should load the target in full once the retry failed too', async () => {
            const { router, location } = createSuite({ cssFailures: Infinity });

            await navigate(router, '/styled');
            await settle();

            expect(location.assign).toHaveBeenCalledTimes(1);
            expect(location.assign).toHaveBeenCalledWith('http://localhost/styled');
            expect(location.reload).not.toHaveBeenCalled();
        });

        it('should not retry or load the same target again within one document', async () => {
            const { router, location } = createSuite({ cssFailures: Infinity });

            await navigate(router, '/styled');
            await settle();
            await navigate(router, '/styled');
            await settle();

            expect(location.assign).toHaveBeenCalledTimes(1);
            expect(location.reload).not.toHaveBeenCalled();
        });

        it('should retry when an earlier navigation settled after this one started', async () => {
            const slow = createDeferred();
            const styled = createDeferred();
            const { router, location } = createSuite({
                routes: [
                    { path: '/slow', component: () => slow.promise.then(() => ({ render: () => null })) },
                    { path: '/late-styled', component: createStyledComponent(1, styled.promise) },
                ],
            });

            const first = navigate(router, '/slow');

            await settle();

            const second = navigate(router, '/late-styled');

            slow.resolve();
            await first;

            styled.resolve();
            await second;
            await settle();

            expect(router.currentRoute.value.path).toEqual('/late-styled');
            expect(location.reload).not.toHaveBeenCalled();
            expect(location.assign).not.toHaveBeenCalled();
        });

        it('should leave a superseded navigation alone once a newer one completed', async () => {
            const styled = createDeferred();
            const { router, location } = createSuite({
                routes: [
                    { path: '/late-styled', component: createStyledComponent(Infinity, styled.promise) },
                ],
            });

            const superseded = navigate(router, '/late-styled');

            // Let it reach its component load before the newer navigation.
            await settle();
            await navigate(router, '/plain');

            styled.resolve();
            await superseded;
            await settle();

            expect(router.currentRoute.value.path).toEqual('/plain');
            expect(location.reload).not.toHaveBeenCalled();
            expect(location.assign).not.toHaveBeenCalled();
        });

        it('should not cancel a newer navigation that is still pending', async () => {
            const slow = createDeferred();
            const styled = createDeferred();
            const { router, location } = createSuite({
                routes: [
                    { path: '/slow', component: () => slow.promise.then(() => ({ render: () => null })) },
                    { path: '/late-styled', component: createStyledComponent(Infinity, styled.promise) },
                ],
            });

            const superseded = navigate(router, '/late-styled');

            await settle();

            const newer = navigate(router, '/slow');

            styled.resolve();
            await superseded;

            slow.resolve();
            await newer;
            await settle();

            expect(router.currentRoute.value.path).toEqual('/slow');
            expect(location.reload).not.toHaveBeenCalled();
            expect(location.assign).not.toHaveBeenCalled();
        });

        it('should reload the document for a stylesheet failing after a redirected navigation', async () => {
            const { router, location } = createSuite({
                routes: [
                    {
                        path: '/old',
                        component: { render: () => null },
                        beforeEnter: () => '/plain',
                    },
                ],
            });

            await navigate(router, '/old');

            expect(router.currentRoute.value.path).toEqual('/plain');
            expect(() => dispatchCssPreloadError()).not.toThrow();
            expect(location.reload).toHaveBeenCalledTimes(1);
        });

        it('should reload the document for a stylesheet failing outside a navigation', () => {
            const { location } = createSuite();

            dispatchCssPreloadError();

            expect(location.reload).toHaveBeenCalledTimes(1);
        });
    });
});
