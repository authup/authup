// @vitest-environment node

/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { install } from '@authup/client-web-kit';
import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { Client } from '@authup/core-kit';
import vuecs from '@vuecs/core';
import installOverlays from '@vuecs/overlays';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';
import {
    Suspense,
    createSSRApp,
    defineComponent,
    h,
} from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { RouteRecordRaw } from 'vue-router';
import { RouterView, createMemoryHistory, createRouter } from 'vue-router';
import { useSectionBreadcrumb } from '../../src/composables/index.ts';
import { provideAdminContext } from '../../src/context/index.ts';
import type { AdminContextOptions } from '../../src/context/index.ts';
import ClientSignInTest from '../../src/record/ClientSignInTest.vue';
import { ARealmCounts, ARecordSummaries, ARecordViewNav } from '../../src/record/index.ts';
import { AdminRouteName, buildAdminRoutes } from '../../src/route/index.ts';
import { adminSections } from '../../src/sections/index.ts';
import { AEntityActivity, AStatsWindowSwitch } from '../../src/stats/index.ts';
import { routerOf } from '../utils/routes.ts';

const noop = () => undefined;

async function render(
    component: Component,
    props: Record<string, unknown>,
    options: Partial<Pick<AdminContextOptions, 'base' | 'sections'>> & {
        path?: string,
        routes?: RouteRecordRaw[],
        handlers?: FakeHandlerMap,
    } = {},
) {
    const pinia = createPinia();
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            ...(options.routes ?? [{
                path: '/clients/test/callback',
                name: AdminRouteName.CLIENT_TEST_CALLBACK,
                component: {},
            }]),
            { path: '/:path(.*)*', component: {} },
        ],
    });

    await router.push(options.path ?? '/');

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
                ...options.handlers,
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
    provideAdminContext(app, {
        sections: options.sections ?? adminSections,
        config: { apiUrl: 'http://fake.test' },
        base: options.base,
    });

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

    it('renders record summaries on the server with prefixed urls', async () => {
        // a server render has no permission verdict yet, so a gated view stays hidden
        const sections = adminSections.map((section) => ({
            ...section,
            views: section.views?.map((view) => ({ ...view, permissions: undefined })),
        }));

        const html = await render(ARecordSummaries, { section: 'users', entityId: 'u1' }, { base: '/admin', sections });

        expect(html).toContain('href="/admin/users/u1/access/roles"');
        expect(html).not.toContain('"/users/u1');
    });

    it('renders the breadcrumb on the server', async () => {
        const Probe = defineComponent({
            setup() {
                const items = useSectionBreadcrumb('roles');

                return () => h('nav', items.value.map((item) => h('a', { href: item.to as string }, item.label)));
            },
        });

        const html = await render(Probe, {}, { base: '/admin', path: '/admin/roles' });

        expect(html).toContain('href="/admin"');
        expect(html).toContain('href="/admin/roles"');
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

    it('renders the sign-in test callback without a verdict, leaving the stored test to the browser', async () => {
        const path = '/admin/clients/test/callback?state=s1&code=c1';
        const routes = buildAdminRoutes({ sections: adminSections, base: '/admin' });

        // an unmatched path would render the same empty comment
        expect(routerOf(routes).resolve(path).name).toBe(AdminRouteName.CLIENT_TEST_CALLBACK);

        const html = await render(RouterView, {}, {
            base: '/admin',
            path,
            routes,
        });

        expect(html).toBe('<!---->');
    });

    it.each<[string, string[]]>([
        // the table's own markup: no server-side loads, so no rows
        ['/admin/users', ['href="/admin/users/add"', 'data-presentation="grid"']],
        ['/admin/users/add', ['<form']],
        ['/admin/users/u1', ['Alpha Record</h1>', 'data-password-open', 'href="/admin/users/u1"']],
        ['/admin/events', ['href="/admin"', 'IP address', 'aria-label="Filters"']],
        ['/admin/events/u1', ['href="/admin/events"', 'Alpha Record</h1>']],
        ['/admin/sessions', ['href="/admin"', 'IP address', 'Expires within 24 hours']],
        ['/admin/sessions/u1', ['href="/admin/sessions"', 'data-session-status']],
        ['/admin/trust-anchors/u1', ['href="/admin/trust-anchors"', 'Alpha Record</h1>']],
        ['/admin/trust-anchors', ['href="/admin/trust-anchors/add"']],
        ['/admin/trust-anchors/add', ['href="/admin/trust-anchors"', '<form']],
        // the path heading carries a badge slot after the name
        ['/admin/paths', ['href="/admin/paths/add"']],
        ['/admin/paths/add', ['href="/admin/paths"', '<form']],
        ['/admin/paths/u1', ['href="/admin/paths"', 'Alpha Record <!---->']],
        ...[
            ['roles', '<form'],
            ['keys', '<form'],
            ['permissions', '<form'],
            ['scopes', '<form'],
            ['realms', '<form'],
            // a form without a form element
            ['clients', 'type="submit"'],
            // the form waits for a picked type or protocol
            ['policies', 'a-picker-item'],
            ['identity-providers', 'a-picker-item'],
        ].flatMap(([name, content]) : [string, string[]][] => [
            [`/admin/${name}`, [`href="/admin/${name}/add"`]],
            [`/admin/${name}/add`, [`href="/admin/${name}"`, content]],
            [`/admin/${name}/u1`, [`href="/admin/${name}"`, 'Alpha Record</h1>']],
        ]),
    ])('renders the page at %s without a DOM', async (path, expected) => {
        const sections = adminSections.filter((section) => section.pages);

        const html = await render(defineComponent({ render: () => h(Suspense, null, { default: () => h(RouterView) }) }), {}, {
            base: '/admin',
            path,
            sections,
            routes: buildAdminRoutes({ sections, base: '/admin' }),
            handlers: Object.fromEntries(sections.map((section) => [`GET /${section.name}/u1`, () => ({
                data: {
                    id: 'u1',
                    name: 'alpha',
                    displayName: 'Alpha Record',
                    type: 'identity',
                },
                meta: {
                    // read by the realm page only
                    endpoints: {
                        issuer: 'http://fake.test',
                        openidConfiguration: 'http://fake.test/openid',
                        jwks: 'http://fake.test/jwks',
                    },
                },
            })])),
        });

        for (const part of expected) {
            expect(html).toContain(part);
        }
    });
});
