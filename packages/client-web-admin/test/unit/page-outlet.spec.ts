/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises } from '@vue/test-utils';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { Component } from 'vue';
import { defineComponent, h } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import PageOutlet from '../../src/route/PageOutlet.ts';
import { AdminSectionName, adminSections, pickAdminSections } from '../../src/sections/index.ts';
import { mountWithAdminContext } from '../utils/mount.ts';
import { PlainHost, SuspendingHost, mountAdminPage } from '../utils/page.ts';

const USER = '5f0e8d6a-0a51-4c4c-9e0f-0a3a5b1c2d01';
const ROLE = '5f0e8d6a-0a51-4c4c-9e0f-0a3a5b1c2d03';
const OTHER_USER = '5f0e8d6a-0a51-4c4c-9e0f-0a3a5b1c2d02';

/** Users and roles with ungated record views, in a host that suspends. */
function mountRecords(
    path: string,
    role: () => Promise<void> = async () => undefined,
    host: Component | undefined = SuspendingHost,
) {
    return mountAdminPage(path, {
        base: '/admin',
        host,
        sections: pickAdminSections(adminSections, [AdminSectionName.USERS, AdminSectionName.ROLES]).map((section) => ({
            ...section,
            views: section.views?.map((view) => ({ ...view, permissions: undefined })),
        })),
        handlers: {
            [`GET /users/${USER}`]: () => ({ data: { id: USER, name: 'ada' }, meta: {} }),
            [`GET /users/${OTHER_USER}`]: () => ({ data: { id: OTHER_USER, name: 'grace' }, meta: {} }),
            [`GET /roles/${ROLE}`]: async () => {
                await role();

                return { data: { id: ROLE, name: 'editors' }, meta: {} };
            },
        },
    });
}

describe('page outlet', () => {
    it('keeps the child of its own page while the next page loads', async () => {
        const gate = Promise.withResolvers<void>();
        const overview = vi.fn();

        const Collection = defineComponent({ render: () => h('div', [h('h1', 'collection'), h(PageOutlet)]) });
        const List = defineComponent({ render: () => h('p', 'list') });
        const Overview = defineComponent({
            props: { entity: { type: Object, default: undefined } },
            setup: (props) => () => {
                overview(props.entity);

                return h('p', `overview ${props.entity?.id}`);
            },
        });
        const RecordPage = defineComponent({
            async setup() {
                await gate.promise;

                return () => h('div', [h('h1', 'record'), h(PageOutlet, { entity: { id: 'r1' } })]);
            },
        });

        const routes : RouteRecordRaw[] = [
            {
                path: '/items',
                component: Collection,
                children: [{ path: '', component: List }],
            },
            {
                path: '/items/:id',
                component: RecordPage,
                children: [{ path: '', component: Overview }],
            },
        ];

        const { wrapper, router } = await mountWithAdminContext(SuspendingHost, { path: '/items', routes });

        await flushPromises();
        expect(wrapper.text()).toBe('collectionlist');

        await router.push('/items/r1');
        await flushPromises();
        expect(wrapper.text()).toBe('collectionlist');
        expect(overview).not.toHaveBeenCalled();

        gate.resolve();
        await flushPromises();
        expect(wrapper.text()).toBe('recordoverview r1');
        expect(overview).toHaveBeenCalledWith({ id: 'r1' });
    });

    it('opens a record from its list', async () => {
        const { wrapper, router } = await mountRecords('/admin/users');

        await router.push(`/admin/users/${USER}`);
        await vi.waitFor(() => expect(wrapper.find('h1').text()).toContain('ada'));
        expect(wrapper.find('[data-record-summaries]').exists()).toBe(true);
    });

    it('leaves a record tab for another section without being sent back to it', async () => {
        const loading = Promise.withResolvers<void>();
        const { wrapper, router } = await mountRecords(`/admin/users/${USER}/access/roles`, () => loading.promise);
        const replace = vi.spyOn(router, 'replace');

        await router.push(`/admin/roles/${ROLE}`);
        await flushPromises();
        expect(wrapper.find('h1').text()).toContain('ada');

        loading.resolve();
        await vi.waitFor(() => expect(wrapper.find('h1').text()).toContain('editors'));
        await flushPromises();
        expect(replace).not.toHaveBeenCalled();
        expect(router.currentRoute.value.path).toBe(`/admin/roles/${ROLE}`);
    });

    it('opens the first view of the tab of another record', async () => {
        const { wrapper, router } = await mountRecords(`/admin/users/${USER}/access/roles`);
        const replace = vi.spyOn(router, 'replace');

        await router.push(`/admin/users/${OTHER_USER}/access`);
        await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(`/admin/users/${OTHER_USER}/access/roles`));
        await vi.waitFor(() => expect(wrapper.find('h1').text()).toContain('grace'));
        expect(replace.mock.calls.map(([to]) => (typeof to === 'object' && 'path' in to ? to.path : to)))
            .toEqual([`/admin/users/${OTHER_USER}/access/roles`]);
    });

    it.each([
        ['a suspending host', SuspendingHost],
        ['a plain host', PlainHost],
    ])('shows the view of the tab it switches to in %s', async (_name, host) => {
        const { wrapper, router } = await mountRecords(`/admin/users/${USER}/access/roles`, undefined, host);

        await vi.waitFor(() => expect(wrapper.find('[data-view]').attributes('data-view')).toBe('roles'));

        await router.push(`/admin/users/${USER}/security/sessions`);
        await vi.waitFor(() => expect(wrapper.find('[data-view]').attributes('data-view')).toBe('sessions'));

        await router.push(`/admin/users/${USER}/access/permissions`);
        await vi.waitFor(() => expect(wrapper.find('[data-view]').attributes('data-view')).toBe('permissions'));
    });
});
