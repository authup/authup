/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { install } from '@authup/client-web-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import vuecs from '@vuecs/core';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import type { Component } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { provideAdminContext } from '../../src/context/index.ts';
import { adminSections } from '../../src/sections/index.ts';
import type { MountWithAdminContextOptions } from './types.ts';

export type { MountWithAdminContextOptions } from './types.ts';

const noop = () => undefined;

/**
 * Mount a component with what a host app provides: the kit over a fake
 * client, vuecs, a memory-history router and the admin context.
 */
export async function mountWithAdminContext(
    component: Component,
    options: MountWithAdminContextOptions = {},
) {
    const pinia = createPinia();
    const router = createRouter({
        history: createMemoryHistory(),
        routes: options.routes ?? [{ path: '/:path(.*)*', component: {} }],
    });

    if (options.path) {
        await router.push(options.path);
    }

    const wrapper = mount(component, {
        global: {
            plugins: [
                pinia,
                router,
                [vuecs, {}],
                [{ install }, {
                    baseURL: 'http://fake.test',
                    httpClient: createFakeClient({ handlers: {} }),
                    pinia,
                    isServer: true,
                    translatorLocale: 'en',
                    cookieGet: noop,
                    cookieSet: noop,
                    cookieUnset: noop,
                }],
                (app) => {
                    provideAdminContext(app, {
                        sections: options.sections ?? adminSections,
                        config: { apiUrl: 'http://fake.test' },
                        base: options.base,
                        breadcrumbRoot: options.breadcrumbRoot,
                    });
                },
            ],
        },
    });

    await flushPromises();

    return { wrapper, router };
}
