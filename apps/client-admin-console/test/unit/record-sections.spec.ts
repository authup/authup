/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { PermissionEvaluationContext } from '@authup/access';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { defineComponent, h } from 'vue';
import { RouterView } from 'vue-router';
import { provideAdminConsoleConfig } from '../../src/di.ts';
import { mountPage, warmRecordViews } from '../utils/index.ts';

/** The shell the console boots with: the pages inject its runtime config. */
const Root = defineComponent({
    setup() {
        provideAdminConsoleConfig({
            apiUrl: 'http://fake.test',
            accountConsoleUrl: 'http://fake.test/console/account',
            basePath: '/console/admin',
            clientId: 'admin-console',
            cookiePath: '/',
            cookieSession: false,
            enabled: true,
        });

        return () => h(RouterView);
    },
});

const ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';

function allow() {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf')
        .mockImplementation(async (_ctx: PermissionEvaluationContext) => undefined);
}

type Section = {
    section: string,
    tabs: string[],
    views: Record<string, string[]>,
};

const SECTIONS : Section[] = [
    {
        section: 'clients',
        tabs: ['Overview', 'Access', 'Security', 'Activity'],
        views: {
            access: ['Roles', 'Permissions', 'Scopes'],
            security: ['Token exchange capabilities', 'Sessions'],
            activity: ['Changes', 'Actions performed'],
        },
    },
    {
        section: 'roles',
        tabs: ['Overview', 'Access', 'Activity'],
        views: {
            access: ['Permissions', 'Users', 'Clients'],
            activity: ['Changes'],
        },
    },
    {
        section: 'permissions',
        tabs: ['Overview', 'Access', 'Activity'],
        views: {
            access: ['Policies', 'Roles', 'Users', 'Clients'],
            activity: ['Changes'],
        },
    },
    {
        section: 'scopes',
        tabs: ['Overview', 'Access', 'Activity'],
        views: {
            access: ['Clients'],
            activity: ['Changes'],
        },
    },
    {
        section: 'identity-providers',
        tabs: ['Overview', 'Access', 'Activity'],
        views: {
            access: ['Roles'],
            activity: ['Changes'],
        },
    },
];

async function mountSection(section: string, suffix: string) {
    const mounted = await mountPage(`/${section}/${ID}${suffix}`, {
        [`GET /${section}/${ID}`]: () => ({
            data: {
                id: ID,
                name: 'subject',
                displayName: 'Subject',
                protocol: 'oauth2',
            },
            meta: {},
        }),
        '*': () => ({
            data: [],
            meta: {
                total: 0,
                limit: 10,
                offset: 0,
            },
        }),
    }, undefined, { root: Root });

    await flushPromises();
    await flushPromises();

    return mounted;
}

describe('record shell on every section', () => {
    beforeAll(warmRecordViews, 30_000);

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe.each(SECTIONS)('/$section/:id', ({
        section,
        tabs,
        views,
    }) => {
        it('should render its tabs', async () => {
            allow();

            const { wrapper } = await mountSection(section, '');

            await vi.waitFor(() => expect(wrapper.findAll('[data-record-tabs] a').map((el) => el.text())).toEqual(tabs), { timeout: 10_000 });

            wrapper.unmount();
        });

        it.each(Object.entries(views))('should list the views of its %s tab', async (tab, labels) => {
            allow();

            const { wrapper } = await mountSection(section, `/${tab}`);

            await vi.waitFor(() => expect(wrapper.findAll('[data-record-views] button').map((el) => el.text())).toEqual(labels), { timeout: 10_000 });

            wrapper.unmount();
        });
    });

    it('should scope the activity of a section to its own entity type', async () => {
        allow();

        const requests : string[] = [];
        const { wrapper } = await mountPage(`/identity-providers/${ID}/activity`, {
            [`GET /identity-providers/${ID}`]: () => ({
                data: { id: ID, name: 'github' },
                meta: {},
            }),
            'GET /events': (request) => {
                requests.push(decodeURIComponent(request.url));

                return {
                    data: [],
                    meta: {
                        total: 0,
                        limit: 10,
                        offset: 0,
                    },
                };
            },
            '*': () => ({
                data: [],
                meta: {
                    total: 0,
                    limit: 10,
                    offset: 0,
                },
            }),
        });

        await vi.waitFor(() => expect(requests.length).toBeGreaterThan(0), { timeout: 10_000 });
        expect(requests.join('')).toContain('identityProvider');

        wrapper.unmount();
    });

    it('should drop the client Security tab without a capability or session permission', async () => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf')
            .mockImplementation(async (ctx: PermissionEvaluationContext) => {
                const requested = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

                const granted = requested.includes('client_update');

                if (!granted) {
                    throw new Error('denied');
                }
            });

        const { wrapper } = await mountSection('clients', '');

        await vi.waitFor(() => expect(wrapper.findAll('[data-record-tabs] a').map((el) => el.text())).toEqual(['Overview', 'Access']), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('should list the sessions started for a client, and offer no revoke-all', async () => {
        allow();

        const requests : string[] = [];
        const { wrapper } = await mountPage(`/clients/${ID}/security?view=sessions`, {
            [`GET /clients/${ID}`]: () => ({
                data: { id: ID, name: 'hub' },
                meta: {},
            }),
            'GET /sessions': (request) => {
                requests.push(decodeURIComponent(request.url));

                return {
                    data: [],
                    meta: {
                        total: 0,
                        limit: 10,
                        offset: 0,
                    },
                };
            },
            '*': () => ({
                data: [],
                meta: {
                    total: 0,
                    limit: 10,
                    offset: 0,
                },
            }),
        }, undefined, { root: Root });

        await vi.waitFor(() => expect(requests.join('')).toContain('clientId'), { timeout: 10_000 });
        expect(requests.join('')).toContain(ID);
        expect(requests.join('')).not.toContain('userId');
        expect(wrapper.text()).not.toContain('Log out everywhere');

        wrapper.unmount();
    });

    it('should redirect the retired child routes onto their tab and view', async () => {
        allow();

        const cases : [string, string, string, string][] = [
            ['clients', 'roles', 'access', 'roles'],
            ['clients', 'permissions', 'access', 'permissions'],
            ['clients', 'scopes', 'access', 'scopes'],
            ['clients', 'token-exchange-capabilities', 'security', 'token-exchange-capabilities'],
            ['roles', 'users', 'access', 'users'],
            ['roles', 'clients', 'access', 'clients'],
            ['roles', 'permissions', 'access', 'permissions'],
            ['permissions', 'policies', 'access', 'policies'],
            ['permissions', 'roles', 'access', 'roles'],
            ['permissions', 'users', 'access', 'users'],
            ['permissions', 'clients', 'access', 'clients'],
            ['scopes', 'clients', 'access', 'clients'],
            ['identity-providers', 'roles', 'access', 'roles'],
        ];

        for (const [section, old, tab, view] of cases) {
            const { wrapper, router } = await mountSection(section, `/${old}`);

            expect(router.currentRoute.value.path, `${section}/${old}`).toEqual(`/${section}/${ID}/${tab}`);
            expect(router.currentRoute.value.query.view, `${section}/${old}`).toEqual(view);
            wrapper.unmount();
        }
    });

    it('should redirect the client url route onto its overview', async () => {
        allow();

        const { wrapper, router } = await mountSection('clients', '/url');

        expect(router.currentRoute.value.path).toEqual(`/clients/${ID}`);
        wrapper.unmount();
    });

    it('should show the url generator on the client overview', async () => {
        allow();

        const { wrapper } = await mountSection('clients', '');

        await vi.waitFor(() => expect(wrapper.find('[data-client-url]').exists()).toBe(true), { timeout: 10_000 });

        wrapper.unmount();
    });
});
