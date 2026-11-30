/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { PermissionEvaluationContext } from '@authup/access';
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
    return wrapper.findAll('[data-record-views] button[aria-pressed="true"]').map((el) => el.text());
}

function viewLabels(wrapper: Awaited<ReturnType<typeof mountUser>>['wrapper']) {
    return wrapper.findAll('[data-record-views] button').map((el) => el.text());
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

        const mounted = await mountUser(`/users/${USER_ID}/access?view=permissions`);

        expect(mounted.wrapper.find('[data-view]').exists()).toBe(false);
        expect(mounted.httpClient.requests.some((request) => request.url.startsWith('user-roles'))).toBe(false);

        release();

        await vi.waitFor(() => expect(mounted.wrapper.find('[data-view="permissions"]').exists()).toBe(true), { timeout: 10_000 });

        mounted.wrapper.unmount();
    });

    it('should render the view named by ?view=', async () => {
        allow('all');

        const { wrapper } = await mountUser(`/users/${USER_ID}/access?view=permissions`);

        await vi.waitFor(() => expect(pressed(wrapper)).toEqual(['Permissions']), { timeout: 10_000 });
        expect(wrapper.find('[data-view="permissions"]').exists()).toBe(true);

        wrapper.unmount();
    });

    it('should fall back to the first view for an unknown key', async () => {
        allow('all');

        const { wrapper } = await mountUser(`/users/${USER_ID}/access?view=nope`);

        await vi.waitFor(() => expect(pressed(wrapper)).toEqual(['Roles']), { timeout: 10_000 });
        expect(wrapper.find('[data-view="roles"]').exists()).toBe(true);

        wrapper.unmount();
    });

    it('should fall back to the first visible view for a view the actor may not see', async () => {
        allow([PermissionName.SESSION_READ]);

        const { wrapper } = await mountUser(`/users/${USER_ID}/security?view=authenticators`);

        await vi.waitFor(() => expect(pressed(wrapper)).toEqual(['Sessions']), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('should redirect the old child routes onto the tab and view', async () => {
        allow('all');

        const roles = await mountUser(`/users/${USER_ID}/roles`);

        expect(roles.router.currentRoute.value.path).toEqual(`/users/${USER_ID}/access`);
        expect(roles.router.currentRoute.value.query.view).toEqual('roles');
        roles.wrapper.unmount();

        const sessions = await mountUser(`/users/${USER_ID}/sessions`);

        expect(sessions.router.currentRoute.value.path).toEqual(`/users/${USER_ID}/security`);
        expect(sessions.router.currentRoute.value.query.view).toEqual('sessions');
        sessions.wrapper.unmount();
    });

    it('should write ?view= and keep the other query keys on select', async () => {
        allow('all');

        const { wrapper, router } = await mountUser(`/users/${USER_ID}/access?q=foo`);

        const button = wrapper.findAll('[data-record-views] button').find((el) => el.text() === 'Permissions');

        await button!.trigger('click');
        await flushPromises();

        expect(router.currentRoute.value.query).toEqual({ q: 'foo', view: 'permissions' });
        await vi.waitFor(() => expect(pressed(wrapper)).toEqual(['Permissions']), { timeout: 10_000 });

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
        expect(viewLabels(wrapper)).toEqual(['Roles', 'Permissions']);

        wrapper.unmount();
    });
});
