/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { provideEntityCollectionViewStore } from '@authup/client-web-components';
import { install } from '@authup/client-web-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import { createRouteFilterStore } from '@vuecs/filters/router';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import type { App, Component } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { defineAdmin } from '../../src/admin/index.ts';
import { adminSections } from '../../src/sections/index.ts';
import type { MountWithAdminContextOptions } from './types.ts';
import { installVuecsPlugins } from './vuecs.ts';

const noop = () => undefined;

/**
 * Mount a component with what a host app provides: the kit over a fake
 * client, vuecs, a memory-history router (the entity views keep their state
 * in its query) and the admin definition.
 */
export async function mountWithAdminContext(
    component: Component,
    options: MountWithAdminContextOptions = {},
) {
    const pinia = createPinia();
    const baseURL = options.apiUrl ?? 'http://fake.test';
    const httpClient = createFakeClient({ handlers: options.handlers ?? {} });

    httpClient.setBaseURL(baseURL);

    const router = createRouter({
        history: createMemoryHistory(),
        routes: options.routes ?? [{ path: '/:path(.*)*', component: {} }],
    });

    if (options.path) {
        await router.push(options.path);
    }

    const wrapper = mount(component, {
        global: {
            // iconify would fetch every icon it has no data for
            stubs: { VCIcon: true },
            plugins: [
                pinia,
                router,
                { install: (app: App) => provideEntityCollectionViewStore(createRouteFilterStore(router), app) },
                installVuecsPlugins,
                [{ install }, {
                    baseURL,
                    httpClient,
                    pinia,
                    isServer: true,
                    translatorLocale: 'en',
                    cookieGet: noop,
                    cookieSet: noop,
                    cookieUnset: noop,
                }],
                defineAdmin({
                    sections: options.sections ?? adminSections,
                    base: options.base,
                    breadcrumbRoot: options.breadcrumbRoot,
                }),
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
