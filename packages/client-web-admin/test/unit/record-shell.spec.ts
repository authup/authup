/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AKeyForm } from '@authup/client-web-components';
import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import { VCBreadcrumb } from '@vuecs/navigation';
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
});
