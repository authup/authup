/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import { AUserForm } from '@authup/client-web-components';
import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import { defineComponent, h } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { adminSections, buildAdminRoutes } from '../../src/index.ts';
import { mountAdminPage } from '../utils/index.ts';

const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';

const Probe = defineComponent({
    props: { entity: { type: Object, default: null } },
    render() {
        return h('p', { class: 'probe' }, this.entity ? this.entity.id : 'none');
    },
});

const Stub = defineComponent({ render: () => h('p', { class: 'stub' }, 'users') });

/** The built table, plus a probe tab under /users/:id and a stub /users. */
const testRoutes : RouteRecordRaw[] = buildAdminRoutes({ sections: adminSections }).map((route) => {
    if (route.path === '/users/:id') {
        return {
            ...route,
            children: [...(route.children || []), { path: 'probe', component: Probe }],
        } as RouteRecordRaw;
    }

    if (route.path === '/users') {
        return { path: '/users', component: Stub };
    }

    return route;
});

describe('src/pages/users/record.vue', () => {
    it('should render the record heading and hand the entity to the child tab', async () => {
        const { wrapper } = await mountAdminPage(`/users/${USER_ID}/probe`, {
            routes: testRoutes,
            handlers: {
                [`GET /users/${USER_ID}`]: () => ({
                    data: {
                        id: USER_ID,
                        name: 'alice',
                        displayName: 'Alice',
                    },
                    meta: {},
                }),
            },
        });

        expect(wrapper.find('h1').text()).toContain('Alice');
        expect(wrapper.find('.probe').text()).toEqual(USER_ID);
    });

    it('should load the record with its email and custom attributes', async () => {
        const { httpClient } = await mountAdminPage(`/users/${USER_ID}/probe`, {
            routes: testRoutes,
            handlers: {
                [`GET /users/${USER_ID}`]: () => ({
                    data: { id: USER_ID, name: 'alice' },
                    meta: {},
                }),
            },
        });

        const request = httpClient.requests.find((item) => item.method === 'GET' &&
            new URL(item.url, 'http://localhost').pathname === `/users/${USER_ID}`);

        expect(decodeURIComponent(request?.url ?? '')).toContain('fields=+email,+attributes');
    });

    it('should land on /users when the record cannot be loaded', async () => {
        const { wrapper, router } = await mountAdminPage(`/users/${USER_ID}`, {
            routes: testRoutes,
            handlers: {
                [`GET /users/${USER_ID}`]: () => {
                    throw new Error('not found');
                },
            },
        });

        expect(router.currentRoute.value.path).toEqual('/users');
        expect(wrapper.find('.stub').exists()).toBe(true);
    });

    it('should replace a name in the URL with the record id, keeping the view and the query', async () => {
        const { wrapper, router } = await mountAdminPage('/users/alice/probe?q=x', {
            routes: testRoutes,
            handlers: {
                'GET /users/alice': () => ({
                    data: { id: USER_ID, name: 'alice' },
                    meta: {},
                }),
                [`GET /users/${USER_ID}`]: () => ({
                    data: { id: USER_ID, name: 'alice' },
                    meta: {},
                }),
            },
        });

        await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual(`/users/${USER_ID}/probe`));
        expect(router.currentRoute.value.query).toEqual({ q: 'x' });
        expect(wrapper.find('.probe').text()).toEqual(USER_ID);
    });

    it('should keep a URL that already names the record by its id', async () => {
        const { router } = await mountAdminPage(`/users/${USER_ID}/probe`, {
            routes: testRoutes,
            handlers: {
                [`GET /users/${USER_ID}`]: () => ({
                    data: { id: USER_ID, name: 'alice' },
                    meta: {},
                }),
            },
        });

        expect(router.currentRoute.value.path).toEqual(`/users/${USER_ID}/probe`);
    });
});

describe('users pages under a base', () => {
    const user = {
        id: USER_ID,
        name: 'alice',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
    };

    const handlers : FakeHandlerMap = {
        'GET /users': () => ({
            data: [user],
            meta: {
                total: 1,
                limit: 10,
                offset: 0,
            },
        }),
        '*': () => ({ data: [], meta: { total: 0 } }),
    };

    beforeEach(() => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async () => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('renders the users list under a base', async () => {
        const { wrapper } = await mountAdminPage('/admin/users', { base: '/admin', handlers });
        const hrefs = () => wrapper.findAll('a').map((el) => el.attributes('href'));

        await vi.waitFor(() => expect(hrefs()).toEqual(expect.arrayContaining([
            '/admin/users/add',
            `/admin/users/${USER_ID}`,
        ])), { timeout: 10_000 });
        expect(hrefs().filter((href) => href?.startsWith('/users'))).toEqual([]);

        wrapper.unmount();
    });

    it('opens a created user under the base', async () => {
        const { wrapper, router } = await mountAdminPage('/admin/users/add', {
            base: '/admin',
            handlers: { ...handlers, [`GET /users/${USER_ID}`]: () => ({ data: user, meta: {} }) },
        });

        wrapper.findComponent(AUserForm).vm.$emit('created', user);

        await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual(`/admin/users/${USER_ID}`), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('lands on the list under the base when the record cannot be loaded', async () => {
        const { wrapper, router } = await mountAdminPage(`/admin/users/${USER_ID}`, {
            base: '/admin',
            handlers: {
                ...handlers,
                [`GET /users/${USER_ID}`]: () => {
                    throw new Error('not found');
                },
            },
        });

        await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual('/admin/users'), { timeout: 10_000 });

        wrapper.unmount();
    });
});
