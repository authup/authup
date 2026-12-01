/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { PermissionEvaluationContext } from '@authup/access';
import { injectStore } from '@authup/client-web-kit';
import { PermissionName } from '@authup/core-kit';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { mountPage, warmRecordViews } from '../utils/index.ts';

const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';

function allow(names: string[] | 'all') {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx: PermissionEvaluationContext) => {
        const requested = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

        const none = names !== 'all' && requested.every((name) => !names.includes(name as string));

        if (none) {
            throw new Error('denied');
        }
    });
}

async function mountUser(path: string) {
    const mounted = await mountPage(path, {
        [`GET /users/${USER_ID}`]: () => ({
            data: {
                id: USER_ID,
                name: 'alice',
                displayName: 'Alice',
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

function tabLabels(wrapper: Awaited<ReturnType<typeof mountUser>>['wrapper']) {
    return wrapper.findAll('[data-record-tabs] a').map((el) => el.text());
}

function pressed(wrapper: Awaited<ReturnType<typeof mountUser>>['wrapper']) {
    return wrapper.findAll('[data-record-views] a[aria-current="page"]').map((el) => el.text());
}

function viewLabels(wrapper: Awaited<ReturnType<typeof mountUser>>['wrapper']) {
    return wrapper.findAll('[data-record-views] a').map((el) => el.text());
}

function crumbs(wrapper: Awaited<ReturnType<typeof mountUser>>['wrapper']) {
    return wrapper.findAll('.vc-breadcrumb-item').map((el) => el.text().trim()).filter((text) => text.length > 0);
}

function viewLinks(wrapper: Awaited<ReturnType<typeof mountUser>>['wrapper']) {
    return wrapper.findAll('[data-record-views] a').map((el) => el.attributes('href'));
}

describe('record shell on /users/:id', () => {
    beforeAll(warmRecordViews, 30_000);

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should render the tabs Overview, Access and Security with every permission', async () => {
        allow('all');

        const { wrapper } = await mountUser(`/users/${USER_ID}`);

        await vi.waitFor(() => expect(tabLabels(wrapper)).toEqual(['Overview', 'Access', 'Security', 'Activity']), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('should drop the Security tab without the three security permissions', async () => {
        allow([PermissionName.USER_UPDATE, PermissionName.USER_ROLE_READ]);

        const { wrapper } = await mountUser(`/users/${USER_ID}`);

        await vi.waitFor(() => expect(tabLabels(wrapper)).toEqual(['Overview', 'Access']), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('should send a tab with no visible view to the record overview', async () => {
        allow([PermissionName.USER_UPDATE, PermissionName.USER_ROLE_READ]);

        const { wrapper, router } = await mountUser(`/users/${USER_ID}/security`);

        await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual(`/users/${USER_ID}`), { timeout: 10_000 });
        expect(wrapper.find('[data-record-views]').exists()).toBe(false);

        wrapper.unmount();
    });

    it('should mount no view before every permission check has settled', async () => {
        const { promise: gate, resolve: release } = Promise.withResolvers<void>();

        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx: PermissionEvaluationContext) => {
            const requested = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

            // the permissions view settles late: until then, the fallback must not mount
            if (requested.includes(PermissionName.USER_PERMISSION_READ)) {
                await gate;
            }
        });

        const mounted = await mountUser(`/users/${USER_ID}/access/permissions`);

        expect(mounted.wrapper.find('[data-view]').exists()).toBe(false);
        expect(mounted.httpClient.requests.some((request) => request.url.startsWith('user-roles'))).toBe(false);

        release();

        await vi.waitFor(() => expect(mounted.wrapper.find('[data-view="permissions"]').exists()).toBe(true), { timeout: 10_000 });

        mounted.wrapper.unmount();
    });

    it('should render the view named by the path', async () => {
        allow('all');

        const { wrapper } = await mountUser(`/users/${USER_ID}/access/permissions`);

        await vi.waitFor(() => expect(pressed(wrapper)).toEqual(['Permissions']), { timeout: 10_000 });
        expect(wrapper.find('[data-view="permissions"]').exists()).toBe(true);

        wrapper.unmount();
    });

    it('should redirect a bare tab to its first visible view', async () => {
        allow('all');

        const { wrapper, router } = await mountUser(`/users/${USER_ID}/access`);

        await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual(`/users/${USER_ID}/access/roles`), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('should redirect ?view= to the view path', async () => {
        allow('all');

        const { wrapper, router } = await mountUser(`/users/${USER_ID}/access?view=permissions&page=2`);

        await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual(`/users/${USER_ID}/access/permissions`), { timeout: 10_000 });
        expect(router.currentRoute.value.query).toEqual({ page: '2' });

        wrapper.unmount();
    });

    it('should redirect the retired child paths onto the tab and view', async () => {
        allow('all');

        const roles = await mountUser(`/users/${USER_ID}/permissions`);

        expect(roles.router.currentRoute.value.path).toEqual(`/users/${USER_ID}/access/permissions`);
        roles.wrapper.unmount();

        const sessions = await mountUser(`/users/${USER_ID}/sessions?page=2`);

        expect(sessions.router.currentRoute.value.path).toEqual(`/users/${USER_ID}/security/sessions`);
        expect(sessions.router.currentRoute.value.query).toEqual({ page: '2' });
        sessions.wrapper.unmount();
    });

    it('should send a hidden view to the first visible one', async () => {
        allow([PermissionName.USER_UPDATE, PermissionName.USER_AUTHENTICATOR_READ]);

        const { wrapper, router } = await mountUser(`/users/${USER_ID}/security/sessions`);

        await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual(`/users/${USER_ID}/security/authenticators`), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('should send an unknown view to the catch-all', async () => {
        allow('all');

        const { wrapper, router } = await mountUser(`/users/${USER_ID}/access/nope`);

        expect(router.currentRoute.value.path).toEqual('/');

        wrapper.unmount();
    });

    it('should link the switch to the view paths', async () => {
        allow('all');

        const { wrapper } = await mountUser(`/users/${USER_ID}/access/roles`);

        await vi.waitFor(() => expect(pressed(wrapper)).toEqual(['Roles']), { timeout: 10_000 });
        expect(viewLinks(wrapper)).toEqual([
            `/users/${USER_ID}/access/roles`,
            `/users/${USER_ID}/access/permissions`,
            `/users/${USER_ID}/access/effective`,
        ]);

        wrapper.unmount();
    });

    it('should start a switched view with a clean query', async () => {
        allow('all');

        const { wrapper, router } = await mountUser(`/users/${USER_ID}/access/roles?page=3`);

        await vi.waitFor(() => expect(pressed(wrapper)).toEqual(['Roles']), { timeout: 10_000 });

        const link = wrapper.findAll('[data-record-views] a').find((el) => el.text() === 'Permissions');

        await link!.trigger('click');
        await flushPromises();

        expect(router.currentRoute.value.path).toEqual(`/users/${USER_ID}/access/permissions`);
        expect(router.currentRoute.value.query).toEqual({});

        wrapper.unmount();
    });

    it('should keep the open view mounted when the verdicts are re-evaluated', async () => {
        allow('all');

        const { wrapper } = await mountUser(`/users/${USER_ID}/access/roles`);

        await vi.waitFor(() => expect(wrapper.find('[data-view="roles"]').exists()).toBe(true), { timeout: 10_000 });

        const before = wrapper.find('[data-view="roles"]').element;

        const store = injectStore(undefined, wrapper.vm.$.appContext.app);

        store.permissionRevision += 1;

        await flushPromises();
        await flushPromises();

        await vi.waitFor(() => expect(pressed(wrapper)).toEqual(['Roles']), { timeout: 10_000 });
        expect(wrapper.find('[data-view="roles"]').element).toBe(before);

        wrapper.unmount();
    });

    it('should name the open view in the breadcrumb', async () => {
        allow('all');

        const { wrapper } = await mountUser(`/users/${USER_ID}/security/authenticators`);

        await vi.waitFor(() => expect(crumbs(wrapper).slice(-2)).toEqual(['Security', 'Authenticators']), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('should render the view a switch link opens', async () => {
        allow('all');

        const { wrapper } = await mountUser(`/users/${USER_ID}/access/roles`);

        await vi.waitFor(() => expect(wrapper.find('[data-view="roles"]').exists()).toBe(true), { timeout: 10_000 });

        const link = wrapper.findAll('[data-record-views] a').find((el) => el.text() === 'Permissions');

        await link!.trigger('click');

        await vi.waitFor(() => expect(wrapper.find('[data-view="permissions"]').exists()).toBe(true), { timeout: 10_000 });
        expect(wrapper.find('[data-view="roles"]').exists()).toBe(false);

        wrapper.unmount();
    });

    it('should mark the tab of the open view active', async () => {
        allow('all');

        const { wrapper } = await mountUser(`/users/${USER_ID}/security/authenticators`);

        await vi.waitFor(() => expect(pressed(wrapper)).toEqual(['Authenticators']), { timeout: 10_000 });
        expect(wrapper.findAll('[data-record-tabs] [data-active]').map((el) => el.text().trim())).toContain('Security');
        expect(wrapper.findAll('[data-record-tabs] [data-active]').map((el) => el.text().trim())).not.toContain('Overview');

        wrapper.unmount();
    });

    it('should switch the views when navigating between the tabs', async () => {
        allow('all');

        const { wrapper, router } = await mountUser(`/users/${USER_ID}/access`);

        await vi.waitFor(() => expect(pressed(wrapper)).toEqual(['Roles']), { timeout: 10_000 });

        await router.push(`/users/${USER_ID}/security`);
        await vi.waitFor(() => expect(pressed(wrapper)).toEqual(['Sessions']), { timeout: 10_000 });
        expect(viewLabels(wrapper)).toEqual(['Sessions', 'Authenticators', 'Connected accounts']);

        await router.push(`/users/${USER_ID}/access`);
        await vi.waitFor(() => expect(pressed(wrapper)).toEqual(['Roles']), { timeout: 10_000 });
        expect(viewLabels(wrapper)).toEqual(['Roles', 'Permissions', 'Effective']);

        wrapper.unmount();
    });
});
