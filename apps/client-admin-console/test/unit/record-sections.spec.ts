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
import { RecordViewSections } from '../../src/config/layout/record-views.ts';
import { ConfigRoot, mountPage, warmRecordViews } from '../utils/index.ts';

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
            security: ['Token exchange capabilities', 'Certificate identities', 'Sessions', 'Authorization'],
            activity: [],
        },
    },
    {
        section: 'roles',
        tabs: ['Overview', 'Access', 'Activity'],
        views: {
            access: ['Permissions', 'Users', 'Clients'],
            activity: [],
        },
    },
    {
        section: 'permissions',
        tabs: ['Overview', 'Access', 'Activity'],
        views: {
            access: ['Policies', 'Roles', 'Users', 'Clients'],
            activity: [],
        },
    },
    {
        section: 'scopes',
        tabs: ['Overview', 'Access', 'Activity'],
        views: {
            access: [],
            activity: [],
        },
    },
    {
        section: 'identity-providers',
        tabs: ['Overview', 'Access', 'Activity'],
        views: {
            access: [],
            activity: [],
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
    }, undefined, { root: ConfigRoot });

    await flushPromises();
    await flushPromises();

    return mounted;
}

describe('record view table', () => {
    it.each(Object.entries(RecordViewSections))('should name every view of %s once', (_section, views) => {
        const keys = (views ?? []).map((view) => view.key);

        expect(new Set(keys).size).toEqual(keys.length);
    });
});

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

            await vi.waitFor(() => expect(wrapper.findAll('[data-record-views] a').map((el) => el.text())).toEqual(labels), { timeout: 10_000 });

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

    it('should drop the client Security tab without a capability, certificate identity or session permission', async () => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf')
            .mockImplementation(async (ctx: PermissionEvaluationContext) => {
                const requested = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

                const granted = requested.includes('client_role_read');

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
        const { wrapper } = await mountPage(`/clients/${ID}/security/sessions`, {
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
        }, undefined, { root: ConfigRoot });

        await vi.waitFor(() => expect(requests.join('')).toContain('clientId'), { timeout: 10_000 });
        expect(requests.join('')).toContain(ID);
        expect(requests.join('')).not.toContain('userId');
        expect(wrapper.text()).not.toContain('Log out everywhere');

        wrapper.unmount();
    });

    it.each([
        ['clients', 'roles', 'access', 'roles'],
        ['clients', 'permissions', 'access', 'permissions'],
        ['clients', 'scopes', 'access', 'scopes'],
        ['clients', 'token-exchange-capabilities', 'security', 'token-exchange-capabilities'],
        ['clients', 'certificate-identities', 'security', 'certificate-identities'],
        ['roles', 'users', 'access', 'users'],
        ['roles', 'clients', 'access', 'clients'],
        ['roles', 'permissions', 'access', 'permissions'],
        ['permissions', 'policies', 'access', 'policies'],
        ['permissions', 'roles', 'access', 'roles'],
        ['permissions', 'users', 'access', 'users'],
        ['permissions', 'clients', 'access', 'clients'],
        ['scopes', 'clients', 'access', 'clients'],
        ['identity-providers', 'roles', 'access', 'roles'],
    ])('should redirect the retired route /%s/:id/%s onto its tab and view', async (section, old, tab, view) => {
        allow();

        const { wrapper, router } = await mountSection(section, `/${old}`);

        expect(router.currentRoute.value.path).toEqual(`/${section}/${ID}/${tab}/${view}`);
        wrapper.unmount();
    });

    it.each(['/url', '/security/url'])('should redirect the retired client url route %s onto the authorization view', async (path) => {
        allow();

        const { wrapper, router } = await mountSection('clients', path);

        expect(router.currentRoute.value.path).toEqual(`/clients/${ID}/security/authorization`);
        wrapper.unmount();
    });

    it('should open the authorization view on the test run for a returning test', async () => {
        allow();

        const view = await mountSection('clients', '/security/authorization?test=s1');

        await vi.waitFor(() => expect(view.wrapper.find('[data-client-sign-in-test]').exists()).toBe(true), { timeout: 10_000 });
        expect(view.wrapper.find('[data-client-url]').exists()).toBe(false);
        view.wrapper.unmount();
    });

    it('should show the url generator first on the authorization view, not the overview', async () => {
        allow();

        const view = await mountSection('clients', '/security/authorization');

        await vi.waitFor(() => expect(view.wrapper.find('[data-client-url]').exists()).toBe(true), { timeout: 10_000 });
        view.wrapper.unmount();

        const overview = await mountSection('clients', '');

        await vi.waitFor(() => expect(overview.wrapper.find('[data-record-summaries]').exists()).toBe(true), { timeout: 10_000 });
        expect(overview.wrapper.find('[data-client-url]').exists()).toBe(false);
        overview.wrapper.unmount();
    });
});
