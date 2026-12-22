/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { provideEntityCollectionViewStore } from '@authup/client-web-components';
import { adminSections, provideAdminContext, provideRecordLinks } from '@authup/client-web-admin';
import { install } from '@authup/client-web-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import vuecs from '@vuecs/core';
import { createRouteFilterStore } from '@vuecs/filters/router';
import installNavigation from '@vuecs/navigation';
import installOverlays from '@vuecs/overlays';
import installTable from '@vuecs/table';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import type { App } from 'vue';
import { Suspense, defineComponent, h } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import { RouterView, createMemoryHistory, createRouter } from 'vue-router';
import { RecordViewSections } from '../../src/config/layout/record-views.ts';
import { provideAdminConsoleConfig } from '../../src/di.ts';
import { routes as appRoutes } from '../../src/router.ts';
import type { MountPageOptions } from './types.ts';

export type { MountPageOptions } from './types.ts';

const noop = () => undefined;

/** The runtime config the console boots with. */
export function provideTestAdminConsoleConfig() {
    provideAdminConsoleConfig({
        apiUrl: 'http://fake.test',
        accountConsoleUrl: 'http://fake.test/console/account',
        basePath: '/console/admin',
        clientId: 'admin-console',
        cookiePath: '/',
        cookieSession: false,
        enabled: true,
    });
}

/** The shell the console boots with, for a page that injects its runtime config (`options.root`). */
export const ConfigRoot = defineComponent({
    setup() {
        provideTestAdminConsoleConfig();

        return () => h(RouterView);
    },
});

/**
 * Mount the page a path resolves to, behind a memory-history router over the
 * real route table. No routing guard and no layout: the page, its
 * `<Suspense>` boundary and its child routes are what is under test.
 *
 * ponytail: installs only what the /users/:id specs need; a page reaching
 * another global component needs its plugin added here.
 */
export async function mountPage(
    path: string,
    handlers: FakeHandlerMap = {},
    routes: RouteRecordRaw[] = appRoutes,
    options: MountPageOptions = {},
) {
    const pinia = createPinia();
    const httpClient = createFakeClient({ handlers });
    const router = createRouter({ history: createMemoryHistory(), routes });

    await router.push(path);

    const root = options.root ?? RouterView;
    const wrapper = mount(defineComponent({
        setup() {
            // as App.vue provides it
            provideRecordLinks();

            return () => h(Suspense, null, { default: () => h(root) });
        },
    }), {
        global: {
            // iconify would fetch every icon it has no data for
            stubs: { VCIcon: true, ...options.stubs },
            plugins: [
                pinia,
                router,
                // the entity views keep their state in the route query, as main.ts wires it
                { install: (app: App) => provideEntityCollectionViewStore(createRouteFilterStore(router), app) },
                [vuecs, {}],
                installOverlays,
                installNavigation,
                // `VCTable` is generic, so a page renders it through the
                // global registration.
                installTable,
                // as main.ts provides it
                (app: App) => {
                    provideAdminContext(app, { sections: adminSections, config: { apiUrl: 'http://fake.test' } });
                },
                [{ install }, {
                    baseURL: 'http://fake.test',
                    httpClient,
                    pinia,
                    isServer: true,
                    translatorLocale: 'en',
                    cookieGet: noop,
                    cookieSet: noop,
                    cookieUnset: noop,
                }],
            ],
        },
    });

    await flushPromises();

    return {
        wrapper,
        router,
        httpClient,
    };
}

/**
 * Import every lazy record view once, so the cold transform is paid in a
 * hook with a generous timeout instead of inside a 1s `vi.waitFor`.
 */
export async function warmRecordViews() {
    await Promise.all(Object.values(RecordViewSections)
        .flat()
        .map((view) => view?.component()));
}
