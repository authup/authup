/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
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
import { mountPage, warmRecordViews } from '../utils/index.ts';

const ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';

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
});
