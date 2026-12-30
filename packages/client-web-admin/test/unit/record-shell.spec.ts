/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AKeyForm, ARealmForm } from '@authup/client-web-components';
import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import { VCBreadcrumb } from '@vuecs/navigation';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import RecordTabBar from '../../src/record/RecordTabBar.vue';
import { mountAdminPage } from '../utils/index.ts';

const show = vi.hoisted(() => vi.fn());

vi.mock('../../src/composables/toast.ts', () => ({ useAdminToast: () => ({ show }) }));

const ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';

const WAIT = { timeout: 10_000 };

const mountPage = (path: string, handlers: FakeHandlerMap) => mountAdminPage(path, { handlers: { ...handlers, '*': () => ({ data: [], meta: { total: 0 } }) } });

describe('src/pages/RecordShell.vue', () => {
    afterEach(() => {
        show.mockReset();
    });

    it('confirms an update and shows it in the heading and the breadcrumb', async () => {
        const { wrapper } = await mountPage(`/keys/${ID}`, { [`GET /keys/${ID}`]: () => ({ data: { id: ID, name: 'first' }, meta: {} }) });

        await vi.waitFor(() => expect(wrapper.findComponent(AKeyForm).exists()).toBe(true), WAIT);

        wrapper.findComponent(AKeyForm).vm.$emit('updated', { id: ID, name: 'second' });

        await vi.waitFor(() => expect(wrapper.find('h1').text()).toEqual('second'));
        expect(show).toHaveBeenCalledWith({ variant: 'success', body: expect.stringContaining('Key') });
        expect(wrapper.findComponent(VCBreadcrumb).props()).toMatchObject({
            items: [
                { to: '/' },
                { to: '/keys' },
                { label: 'second', to: `/keys/${ID}` },
            ],
        });

        wrapper.findComponent(AKeyForm).vm.$emit('failed', new Error('broken'));

        await vi.waitFor(() => expect(show).toHaveBeenLastCalledWith(expect.objectContaining({ variant: 'warning' })));

        wrapper.unmount();
    });

    it('leads the tabs of a section without record views with a way back', async () => {
        const { wrapper } = await mountPage(`/keys/${ID}`, { [`GET /keys/${ID}`]: () => ({ data: { id: ID, name: 'first' }, meta: {} }) });

        await vi.waitFor(() => expect(wrapper.findComponent(RecordTabBar).exists()).toBe(true), WAIT);
        expect(wrapper.findComponent(RecordTabBar).props('items')).toMatchObject([
            { name: '', url: '/keys' },
            { name: 'General', url: `/keys/${ID}` },
        ]);
        expect(wrapper.findAll('[data-record-tabs] a').map((el) => el.attributes('href'))).toEqual(['/keys', `/keys/${ID}`]);

        wrapper.unmount();
    });

    it('shows no tab for an overview that is alone', async () => {
        const { wrapper } = await mountPage(`/trust-anchors/${ID}`, { [`GET /trust-anchors/${ID}`]: () => ({ data: { id: ID, name: 'first' }, meta: {} }) });

        await vi.waitFor(() => expect(wrapper.findComponent(RecordTabBar).exists()).toBe(true), WAIT);
        expect(wrapper.findComponent(RecordTabBar).props('items')).toMatchObject([{ name: '', url: '/trust-anchors' }]);

        wrapper.unmount();
    });

    it('reads the endpoints of a realm again once it is renamed', async () => {
        let name = 'first';
        const { wrapper } = await mountPage(`/realms/${ID}`, {
            [`GET /realms/${ID}`]: () => ({
                data: { id: ID, name },
                meta: {
                    endpoints: {
                        issuer: `https://idp/realms/${name}`,
                        openidConfiguration: '',
                        jwks: '',
                    },
                },
            }),
        });

        await vi.waitFor(() => expect(wrapper.text()).toContain('https://idp/realms/first'), WAIT);

        name = 'second';
        wrapper.findComponent(ARealmForm).vm.$emit('updated', { id: ID, name });

        await vi.waitFor(() => expect(wrapper.text()).toContain('https://idp/realms/second'), WAIT);

        wrapper.unmount();
    });

    it('shows the folders of a filed record, not a policy option named path', async () => {
        const filed = await mountPage(`/users/${ID}`, {
            [`GET /users/${ID}`]: () => ({
                data: {
                    id: ID,
                    name: 'alice',
                    path: { id: 'p1', path: 'staff' },
                },
                meta: {},
            }),
        });

        await vi.waitFor(() => expect(filed.wrapper.findComponent(VCBreadcrumb).props()).toMatchObject({
            items: [
                { to: '/' },
                { to: '/users' },
                { label: 'staff', to: '/paths/p1' },
                { label: 'alice' },
            ],
        }), WAIT);
        filed.wrapper.unmount();

        const policy = await mountPage(`/policies/${ID}`, {
            [`GET /policies/${ID}`]: () => ({
                data: {
                    id: ID,
                    name: 'custom',
                    type: 'custom',
                    path: 'a/b',
                },
                meta: {},
            }),
        });

        await vi.waitFor(() => expect(policy.wrapper.findComponent(VCBreadcrumb).props()).toMatchObject({
            items: [
                { to: '/' },
                { to: '/policies' },
                { label: 'custom' },
            ],
        }), WAIT);
        policy.wrapper.unmount();
    });

    it('returns to the collection when the read fails', async () => {
        const { wrapper, router } = await mountPage(`/keys/${ID}`, {
            [`GET /keys/${ID}`]: () => {
                throw new Error('not found');
            },
        });

        await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual('/keys'), WAIT);

        wrapper.unmount();
    });

    it.each([
        'keys',
        // frames its record itself
        'sessions',
    ])('leaves a visitor who moved on where they are when the read of %s fails', async (section) => {
        const { promise: held, reject: fail } = Promise.withResolvers<void>();
        // the other record carries the same key, so the URL param alone tells nothing
        const { wrapper, router } = await mountPage(`/${section}/admin`, {
            [`GET /${section}/admin`]: () => held,
            'GET /users/admin': () => ({ data: { id: 'admin', name: 'admin' }, meta: {} }),
        });

        await router.push('/users/admin');

        const replace = vi.spyOn(router, 'replace');

        fail(new Error('not found'));
        await vi.waitFor(() => expect(wrapper.find('h1').text()).toEqual('admin'), WAIT);

        expect(replace).not.toHaveBeenCalled();
        expect(router.currentRoute.value.path).toEqual('/users/admin');

        wrapper.unmount();
    });

    it('leaves the URL of another record alone when a read by name finishes late', async () => {
        const { promise: held, resolve: release } = Promise.withResolvers<void>();
        const { wrapper, router } = await mountPage('/keys/first', {
            'GET /keys/first': async () => {
                await held;

                return { data: { id: ID, name: 'first' }, meta: {} };
            },
            'GET /users/admin': () => ({ data: { id: 'admin', name: 'admin' }, meta: {} }),
        });

        await router.push('/users/admin');
        release();
        await vi.waitFor(() => expect(wrapper.find('h1').text()).toEqual('admin'), WAIT);
        await flushPromises();

        expect(router.currentRoute.value.path).toEqual('/users/admin');

        wrapper.unmount();
    });
});
