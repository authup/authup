/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, onMounted } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import { useRoute } from 'vue-router';
import PageHeader from '../../src/components/header.vue';
import DefaultLayout from '../../src/layouts/default.vue';
import { routes } from '../../src/router.ts';
import { mountPage, provideTestAdminConsoleConfig } from '../utils/index.ts';

const ROLE_A = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3a';
const ROLE_B = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3b';

function buildRole(id: string, name: string) {
    return {
        data: {
            id,
            name,
            displayName: name,
        },
        meta: {},
    };
}

// The layout as main.ts mounts it: under the injected runtime config,
// which the navigation drawer reads for the account console link.
const Layout = defineComponent({
    setup() {
        provideTestAdminConsoleConfig();

        return () => h(DefaultLayout);
    },
});

const STUBS = {
    PageHeader: true,
    // renders the slots the drawer fills (top items, preferences)
    PageSidebar: { template: '<div><slot name="top" /><slot name="bottom" /></div>' },
    PageFooter: true,
};

describe('src/layouts/default.vue', () => {
    it('should load the other record when only the id changes', async () => {
        const {
            wrapper,
            router,
            httpClient,
        } = await mountPage(`/roles/${ROLE_A}`, {
            [`GET /roles/${ROLE_A}`]: () => buildRole(ROLE_A, 'alpha'),
            [`GET /roles/${ROLE_B}`]: () => buildRole(ROLE_B, 'beta'),
        }, routes, { root: Layout, stubs: STUBS });

        expect(wrapper.find('h1').text()).toContain('alpha');

        await router.push(`/roles/${ROLE_B}`);
        await flushPromises();

        expect(wrapper.find('h1').text()).toContain('beta');
        expect(httpClient.requests.some((request) => request.url?.includes(ROLE_B))).toBe(true);
    });

    it('should keep the record page when only its tab changes', async () => {
        const recordReads = () => httpClient.requests.filter(
            (request) => request.method === 'GET' &&
                new URL(request.url, 'http://localhost').pathname === `/roles/${ROLE_A}`,
        ).length;

        const {
            router,
            httpClient,
        } = await mountPage(`/roles/${ROLE_A}`, {
            [`GET /roles/${ROLE_A}`]: () => buildRole(ROLE_A, 'alpha'),
            '*': () => ({
                data: [],
                meta: {
                    total: 0,
                    limit: 10,
                    offset: 0,
                },
            }),
        }, routes, { root: Layout, stubs: STUBS });

        expect(recordReads()).toEqual(1);

        await router.push(`/roles/${ROLE_A}/users`);
        await flushPromises();

        // same params, so the same [id].vue instance: no second record read
        expect(recordReads()).toEqual(1);
    });

    it('should keep the page instance on a query-only change', async () => {
        let mounts = 0;

        const Probe = defineComponent({
            setup() {
                const route = useRoute();

                onMounted(() => {
                    mounts++;
                });

                return () => h('p', { class: 'probe' }, String(route.query.page ?? ''));
            },
        });

        const testRoutes : RouteRecordRaw[] = [{ path: '/probe/:id', component: Probe }];

        const { wrapper, router } = await mountPage('/probe/a', {}, testRoutes, { root: Layout, stubs: STUBS });

        await router.push('/probe/a?page=2');
        await flushPromises();

        expect(wrapper.find('.probe').text()).toEqual('2');
        expect(mounts).toEqual(1);

        await router.push('/probe/b');
        await flushPromises();

        expect(mounts).toEqual(2);
    });

    describe('navigation drawer', () => {
        const probeRoutes : RouteRecordRaw[] = [{ path: '/probe/:id', component: { render: () => h('p') } }];

        const findDrawer = () => document.body.querySelector<HTMLElement>('.page-navigation-drawer');

        it('should open from the header trigger with a translated title and close label', async () => {
            const { wrapper } = await mountPage('/probe/a', {}, probeRoutes, { root: Layout, stubs: STUBS });

            expect(findDrawer()).toBeNull();

            wrapper.findComponent(PageHeader).vm.$emit('openNavigation');
            await flushPromises();

            const drawer = findDrawer();

            expect(drawer).not.toBeNull();
            expect(drawer?.getAttribute('role')).toEqual('dialog');
            expect(drawer?.querySelector('.vc-drawer-title')?.textContent).toEqual('Navigation');
            expect(drawer?.querySelector('.vc-drawer-close')?.getAttribute('aria-label')).toEqual('Close navigation');
            expect(drawer?.querySelector('.navigation-drawer-label')?.textContent?.trim()).toEqual('Menu');
            expect(drawer?.querySelector('.navigation-drawer-section .vc-nav-link')?.textContent).toContain('General');
            expect(drawer?.querySelector('.navigation-drawer-gadgets')).not.toBeNull();
            // no session in this mount, so no session row
            expect(drawer?.querySelector('.sidebar-session')).toBeNull();
            expect(wrapper.findComponent(PageHeader).props('navigationOpen')).toBe(true);

            wrapper.unmount();
        });

        it('should close when a navigation changes the route', async () => {
            const { wrapper, router } = await mountPage('/probe/a', {}, probeRoutes, { root: Layout, stubs: STUBS });

            wrapper.findComponent(PageHeader).vm.$emit('openNavigation');
            await flushPromises();

            expect(findDrawer()).not.toBeNull();

            await router.push('/probe/b');
            await flushPromises();

            expect(findDrawer()).toBeNull();
            expect(wrapper.findComponent(PageHeader).props('navigationOpen')).toBe(false);

            wrapper.unmount();
        });
    });
});
