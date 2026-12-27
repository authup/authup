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
import type { PropType } from 'vue';
import { defineComponent, h } from 'vue';
import { RouterView } from 'vue-router';
import type { User } from '@authup/core-kit';
import type { AdminOverviewPageEmits, AdminOverviewPageProps } from '../../src/index.ts';
import {
    adminSections,
    defineAdminSection,
    findAdminSection,
    useSectionBreadcrumb,
} from '../../src/index.ts';
import { mountAdminPage } from '../utils/page.ts';

const USER = '5f0e8d6a-0a51-4c4c-9e0f-0a3a5b1c2d01';

const Overview = defineComponent({
    props: { entity: { type: Object as PropType<AdminOverviewPageProps<User>['entity']>, required: true } },
    emits: {
        updated: (..._args: AdminOverviewPageEmits<User>['updated']) => true,
        failed: (..._args: AdminOverviewPageEmits<User>['failed']) => true,
    },
    setup(props, { emit }) {
        return () => h('button', { onClick: () => emit('updated', { ...props.entity, name: 'grace' }) }, props.entity.name);
    },
});

const Invoices = defineComponent({
    props: { entity: { type: Object as PropType<{ id: string }>, required: true } },
    setup: (props) => () => h('p', `invoices of ${props.entity.id}`),
});

const Billing = defineComponent({
    setup() {
        const items = useSectionBreadcrumb('billing');

        return () => h('div', [h('h1', items.value.map((item) => item.label).join(' > ')), h(RouterView)]);
    },
});

const users = findAdminSection(adminSections, 'users')!;

const sections = [
    defineAdminSection({
        ...users,
        pages: { ...users.pages!, overview: async () => Overview },
        tabs: [{ key: 'billing', label: 'Billing' }],
        views: [
            ...users.views!,
            {
                key: 'invoices',
                tab: 'billing',
                label: 'Invoices',
                component: async () => Invoices,
            },
        ],
    }),
    defineAdminSection({
        name: 'billing',
        path: 'billing',
        icon: 'fa6-solid:coins',
        label: 'Billing',
        permissions: [],
        pages: {
            collection: { component: async () => Billing, permissions: [] },
            list: async () => defineComponent({ render: () => h('p', 'all invoices') }),
        },
    }),
];

function mountCustom(path: string) {
    return mountAdminPage(path, {
        base: '/admin',
        breadcrumbRoot: { label: 'Admin', url: '/admin' },
        sections,
        handlers: { [`GET /users/${USER}`]: () => ({ data: { id: USER, name: 'ada' }, meta: {} }) },
    });
}

describe('sections of a host', () => {
    it('mounts an own section with plain-text labels', async () => {
        const { wrapper } = await mountCustom('/admin/billing');

        expect(wrapper.find('h1').text()).toBe('Admin > Billing');
        expect(wrapper.text()).toContain('all invoices');
    });

    it('hands the record to a replaced overview and takes its update', async () => {
        const { wrapper } = await mountCustom(`/admin/users/${USER}`);
        const button = wrapper.findAll('button').find((item) => item.text() === 'ada')!;

        await button.trigger('click');
        await flushPromises();

        expect(wrapper.find('h1').text()).toContain('grace');
    });

    it('shows an own tab with its view', async () => {
        const { wrapper, router } = await mountCustom(`/admin/users/${USER}/billing`);

        await vi.waitFor(() => expect(wrapper.text()).toContain(`invoices of ${USER}`));
        expect(router.currentRoute.value.path).toBe(`/admin/users/${USER}/billing/invoices`);
        expect(wrapper.findAll('a').find((item) => item.text() === 'Billing')?.attributes('href')).toBe(`/admin/users/${USER}/billing`);
    });

    it.each([
        'realms',
        'keys',
        'paths',
        'policies',
        'events',
        'trust-anchors',
    ])('shows an own tab on the record page of %s', async (name) => {
        const section = findAdminSection(adminSections, name)!;
        const { wrapper } = await mountAdminPage(`/${name}/${USER}/billing/invoices`, {
            sections: [defineAdminSection({
                ...section,
                tabs: [{ key: 'billing', label: 'Billing' }],
                views: [{
                    key: 'invoices',
                    tab: 'billing',
                    label: 'Invoices',
                    component: async () => Invoices,
                }],
            })],
            handlers: { [`GET /${name}/${USER}`]: () => ({ data: { id: USER, name: 'ada' }, meta: { endpoints: {} } }) },
        });

        await vi.waitFor(() => expect(wrapper.text()).toContain(`invoices of ${USER}`));
        expect(wrapper.findAll('a').find((item) => item.text() === 'Billing')?.attributes('href')).toBe(`/${name}/${USER}/billing`);
    });

    it.each([
        'events',
        'paths',
        'sessions',
    ])('names %s by the label and icon the host gave it', async (name) => {
        const mountPage = (path: string) => mountAdminPage(path, {
            sections: [{
                ...findAdminSection(adminSections, name)!,
                label: 'Archive',
                icon: 'fa6-solid:box',
            }],
            handlers: {
                [`GET /${name}/${USER}`]: () => ({ data: { id: USER, name: 'ada' }, meta: {} }),
                '*': () => ({ data: [], meta: { total: 0 } }),
            },
        });

        const collection = await mountPage(`/${name}`);

        await vi.waitFor(() => expect(collection.wrapper.find('h1').text()).toBe('Archive'));
        expect(collection.wrapper.find('h1 v-c-icon-stub').attributes('name')).toBe('fa6-solid:box');
        collection.wrapper.unmount();

        const record = await mountPage(`/${name}/${USER}`);

        await vi.waitFor(() => expect(record.wrapper.find('h1 v-c-icon-stub').attributes('name')).toBe('fa6-solid:box'));
        record.wrapper.unmount();
    });
});
