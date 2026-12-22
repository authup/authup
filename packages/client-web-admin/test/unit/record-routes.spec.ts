/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import { AClientForm } from '@authup/client-web-components';
import type { AuthorizationCheckPayload } from '@authup/core-http-kit';
import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { RouteRecordRaw } from 'vue-router';
import { adminSections, buildAdminRoutes } from '../../src/index.ts';
import { mountAdminPage, warmRecordViews } from '../utils/index.ts';

const toast = vi.hoisted(() => vi.fn());

vi.mock('@vuecs/overlays', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useToast: () => ({ add: toast }),
    useAlertDialog: () => async () => true,
}));

const ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';

/** The built table inside a host's own start page and catch-all. */
const routes : RouteRecordRaw[] = [
    { path: '/', component: {} },
    ...buildAdminRoutes({ sections: adminSections }),
    { path: '/:pathMatch(.*)*', redirect: '/' },
];

async function mountSection(section: string, suffix: string, handlers: FakeHandlerMap = {}) {
    const mounted = await mountAdminPage(`/${section}/${ID}${suffix}`, {
        routes,
        handlers: {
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
            ...handlers,
        },
    });

    await flushPromises();
    await flushPromises();

    return mounted;
}

function crumbs(wrapper: Awaited<ReturnType<typeof mountSection>>['wrapper']) {
    return wrapper.findAll('.vc-breadcrumb-item').map((el) => el.text().trim()).filter((text) => text.length > 0);
}

describe('record pages', () => {
    beforeAll(warmRecordViews, 30_000);

    beforeEach(() => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async () => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        toast.mockClear();
    });

    it.each([
        ['users', ['Overview', 'Access', 'Security', 'Activity']],
        ['clients', ['Overview', 'Access', 'Security', 'Activity']],
        ['roles', ['Overview', 'Access', 'Activity']],
        ['permissions', ['Overview', 'Access', 'Activity']],
        ['scopes', ['Overview', 'Access', 'Activity']],
        ['identity-providers', ['Overview', 'Access', 'Activity']],
    ])('should render the tabs of /%s/:id', async (section, tabs) => {
        const { wrapper } = await mountSection(section, '');

        await vi.waitFor(() => expect(wrapper.findAll('[data-record-tabs] a').map((el) => el.text())).toEqual(tabs), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('should redirect ?view= to the view path', async () => {
        const { wrapper, router } = await mountSection('users', '/access?view=permissions&page=2');

        await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual(`/users/${ID}/access/permissions`), { timeout: 10_000 });
        expect(router.currentRoute.value.query).toEqual({ page: '2' });

        wrapper.unmount();
    });

    it('should redirect the retired child paths onto the tab and view', async () => {
        const roles = await mountSection('users', '/permissions');

        expect(roles.router.currentRoute.value.path).toEqual(`/users/${ID}/access/permissions`);
        roles.wrapper.unmount();

        const sessions = await mountSection('users', '/sessions?page=2');

        expect(sessions.router.currentRoute.value.path).toEqual(`/users/${ID}/security/sessions`);
        expect(sessions.router.currentRoute.value.query).toEqual({ page: '2' });
        sessions.wrapper.unmount();
    });

    it('should send an unknown view to the catch-all', async () => {
        const { wrapper, router } = await mountSection('users', '/access/nope');

        expect(router.currentRoute.value.path).toEqual('/');

        wrapper.unmount();
    });

    it('should name the open view in the breadcrumb', async () => {
        const { wrapper } = await mountSection('users', '/security/authenticators');

        await vi.waitFor(() => expect(crumbs(wrapper).slice(-2)).toEqual(['Security', 'Authenticators']), { timeout: 10_000 });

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
        const { wrapper, router } = await mountSection(section, `/${old}`);

        expect(router.currentRoute.value.path).toEqual(`/${section}/${ID}/${tab}/${view}`);
        wrapper.unmount();
    });

    it.each(['/url', '/security/url'])('should redirect the retired client url route %s onto the authorization view', async (path) => {
        const { wrapper, router } = await mountSection('clients', path);

        expect(router.currentRoute.value.path).toEqual(`/clients/${ID}/security/authorization`);
        wrapper.unmount();
    });

    it.each([
        'users',
        'clients',
        'roles',
        'permissions',
        'scopes',
        'identity-providers',
        'sessions',
    ])('should show the summaries of the record on the overview of /%s/:id', async (section) => {
        const { wrapper } = await mountSection(section, '');

        await vi.waitFor(() => expect(wrapper.find('[data-record-summaries]').exists()).toBe(true), { timeout: 4_000 });
        // the link names both the section and the record the page passed on
        await vi.waitFor(() => expect(wrapper.find('[data-record-summary="events"] a').attributes('href'))
            .toEqual(`/${section}/${ID}/activity/events`));

        wrapper.unmount();
    });

    it('should show no url generator on the client overview', async () => {
        const { wrapper } = await mountSection('clients', '');

        await vi.waitFor(() => expect(wrapper.findComponent(AClientForm).exists()).toBe(true), { timeout: 4_000 });
        expect(wrapper.find('[data-client-url]').exists()).toBe(false);

        wrapper.unmount();
    });

    it('should count the realm of the page on the realm overview', async () => {
        const { wrapper, httpClient } = await mountSection('realms', '', {
            [`GET /realms/${ID}`]: () => ({
                data: { id: ID, name: 'subject' },
                meta: {
                    endpoints: {
                        issuer: 'http://localhost/realms/subject',
                        openidConfiguration: 'http://localhost/realms/subject/.well-known/openid-configuration',
                        jwks: 'http://localhost/realms/subject/jwks',
                    },
                },
            }),
            'POST /authorization/check': (request) => {
                const { names = [], targetRealms } = request.body as AuthorizationCheckPayload;

                return names.map((name) => ({ name, targetRealms: Array.isArray(targetRealms) ? targetRealms : [] }));
            },
        });

        await vi.waitFor(() => expect(wrapper.find('[data-realm-count="users"]').exists()).toBe(true), { timeout: 4_000 });

        const reads = httpClient.requests.filter((request) => request.method === 'GET' && request.url.startsWith('users'));

        expect(reads.length).toBeGreaterThan(0);
        expect(reads.every((request) => decodeURIComponent(request.url).includes(ID))).toBe(true);

        wrapper.unmount();
    });

    it('should show an error toast when a view action is refused', async () => {
        const junctionId = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

        const { wrapper } = await mountSection('users', '/access/roles', {
            'GET /user-roles': () => ({
                data: [{
                    id: junctionId,
                    userId: ID,
                    roleId: 'r1',
                    role: { id: 'r1', name: 'admin-role' },
                    createdAt: '2026-01-01T00:00:00.000Z',
                }],
                meta: {
                    total: 1,
                    limit: 10,
                    offset: 0,
                },
            }),
            [`DELETE /user-roles/${junctionId}`]: () => {
                throw new Error('forbidden');
            },
        });

        const removeButton = () => wrapper.findAll('table button').find((button) => button.text() === 'Remove');

        await vi.waitFor(() => expect(removeButton()).toBeDefined(), { timeout: 4_000 });
        expect(toast).not.toHaveBeenCalled();

        await removeButton()!.trigger('click');

        await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ color: 'warning' })));
        expect(toast).toHaveBeenCalledTimes(1);

        wrapper.unmount();
    });
});
