// @vitest-environment node

/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { install } from '@authup/client-web-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { Client } from '@authup/core-kit';
import vuecs from '@vuecs/core';
import installOverlays from '@vuecs/overlays';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { provideAdminContext } from '../../src/context/index.ts';
import ClientSignInTest from '../../src/record/ClientSignInTest.vue';
import { ARealmCounts, ARecordSummaries, ARecordViewNav } from '../../src/record/index.ts';
import { AdminRouteName } from '../../src/route/index.ts';
import { adminSections } from '../../src/sections/index.ts';
import { AEntityActivity, AStatsWindowSwitch } from '../../src/stats/index.ts';

const noop = () => undefined;

async function render(component: Component, props: Record<string, unknown>) {
    const pinia = createPinia();
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{
            path: '/clients/test/callback',
            name: AdminRouteName.CLIENT_TEST_CALLBACK,
            component: {},
        }, { path: '/', component: {} }],
    });

    await router.push('/');

    const app = createSSRApp({ render: () => h(component, props) });

    app.component('VCIcon', { render: () => null });
    app.use(pinia);
    app.use(router);
    app.use(vuecs, {});
    app.use(installOverlays);
    app.use({ install }, {
        baseURL: 'http://fake.test',
        httpClient: createFakeClient({
            handlers: {
                '*': () => ({
                    data: [],
                    meta: {
                        total: 0,
                        limit: 10,
                        offset: 0,
                    },
                }),
            },
        }),
        pinia,
        isServer: true,
        cookieGet: noop,
        cookieSet: noop,
        cookieUnset: noop,
    });
    provideAdminContext(app, { sections: adminSections, config: { apiUrl: 'http://fake.test' } });

    return renderToString(app);
}

describe('server render', () => {
    it.each<[string, Component, Record<string, unknown>]>([
        ['ARealmCounts', ARealmCounts, { realmId: 'r1' }],
        ['ARecordSummaries', ARecordSummaries, { section: 'users', entityId: 'u1' }],
        ['ARecordViewNav', ARecordViewNav, {
            section: 'users',
            tab: 'access',
            entityId: 'u1',
        }],
        ['AEntityActivity', AEntityActivity, { type: 'user', load: async () => ({ data: [], meta: { total: 0 } }) }],
        ['AStatsWindowSwitch', AStatsWindowSwitch, { modelValue: '7d' }],
    ])('renders %s without a DOM', async (_name, component, props) => {
        expect(typeof window).toBe('undefined');
        await expect(render(component, props)).resolves.toBeTypeOf('string');
    });

    it('renders the sign-in test without a DOM, leaving the callback to the browser', async () => {
        const entity = {
            id: 'c1',
            builtIn: false,
            redirectUri: 'https://app.example.com/**',
        } as Client;

        const html = await render(ClientSignInTest, { entity });

        expect(html).toContain('data-client-sign-in-test');
        expect(html).not.toContain('/clients/test/callback');
    });
});
