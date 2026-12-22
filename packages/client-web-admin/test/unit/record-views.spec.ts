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
import { defineComponent, h, ref } from 'vue';
import type { AdminVisibleViews } from '../../src/record/index.ts';
import { useRecordTabs, useVisibleViews } from '../../src/record/index.ts';
import { adminSections, defineAdminSection, findAdminSection } from '../../src/sections/index.ts';
import type { MountWithAdminContextOptions } from '../utils/index.ts';
import { mountRecord, mountWithAdminContext, warmRecordViews } from '../utils/index.ts';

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
    const mounted = await mountRecord(path, {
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

function viewLinks(wrapper: Awaited<ReturnType<typeof mountUser>>['wrapper']) {
    return wrapper.findAll('[data-record-views] a').map((el) => el.attributes('href'));
}

describe('record shell', () => {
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

    it('should send a hidden view to the first visible one', async () => {
        allow([PermissionName.USER_UPDATE, PermissionName.USER_AUTHENTICATOR_READ]);

        const { wrapper, router } = await mountUser(`/users/${USER_ID}/security/sessions`);

        await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual(`/users/${USER_ID}/security/authenticators`), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('should link the switch to the view paths', async () => {
        allow('all');

        const { wrapper } = await mountUser(`/users/${USER_ID}/access/roles`);

        await vi.waitFor(() => expect(pressed(wrapper)).toEqual(['Roles']), { timeout: 10_000 });
        expect(viewLinks(wrapper)).toEqual([
            `/users/${USER_ID}/access/roles`,
            `/users/${USER_ID}/access/permissions`,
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
        expect(viewLabels(wrapper)).toEqual(['Roles', 'Permissions']);

        wrapper.unmount();
    });
});

/** Runs a composable in the setup of a component below the admin context. */
async function withSetup<T>(setup: () => T, options: MountWithAdminContextOptions) : Promise<T> {
    let output : T | undefined;

    await mountWithAdminContext(defineComponent({
        setup() {
            output = setup();

            return () => h('div');
        },
    }), options);

    return output!;
}

describe('src/record/composable', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('builds tab urls under the base', async () => {
        allow('all');

        const tabs = await withSetup(() => useRecordTabs('users', ref('u1')), { base: '/admin' });

        expect(tabs.value.map((tab) => tab.url)).toEqual([
            '/admin/users/u1',
            '/admin/users/u1/access',
            '/admin/users/u1/security',
            '/admin/users/u1/activity',
        ]);
    });

    it('has no tabs for an unmounted section', async () => {
        allow('all');

        const tabs = await withSetup(() => useRecordTabs('users', ref('u1')), { sections: [] });

        expect(tabs.value).toEqual([]);
    });

    it('hides a view the host removed from the section', async () => {
        allow('all');

        const users = findAdminSection(adminSections, 'users')!;
        const trimmed = defineAdminSection({ ...users, views: users.views!.filter((view) => view.key !== 'authenticators') });

        const { views } = await withSetup<AdminVisibleViews>(() => useVisibleViews('users'), { sections: [trimmed] });
        const security = views.value.filter((view) => view.tab === 'security').map((view) => view.key);

        expect(security).toEqual(['sessions', 'identity-provider-accounts']);
    });
});
