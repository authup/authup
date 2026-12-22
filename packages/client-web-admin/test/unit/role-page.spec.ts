/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ARoleForm } from '@authup/client-web-components';
import { flushPromises } from '@vue/test-utils';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { mountAdminPage } from '../utils/index.ts';

const show = vi.hoisted(() => vi.fn());

vi.mock('../../src/composables/toast.ts', () => ({ useAdminToast: () => ({ show }) }));

const ROLE_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';

const role = {
    id: ROLE_ID,
    name: 'editor',
    displayName: null,
    description: null,
    realmId: null,
    pathId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('src/pages/roles/record.vue', () => {
    it('confirms a save and follows the saved name', async () => {
        const { wrapper } = await mountAdminPage(`/roles/${ROLE_ID}`, {
            handlers: {
                [`GET /roles/${ROLE_ID}`]: () => ({ data: role, meta: {} }),
                [`POST /roles/${ROLE_ID}`]: (request) => ({
                    data: {
                        ...role,
                        ...(request.body as Partial<typeof role>),
                        updatedAt: '2026-01-02T00:00:00.000Z',
                    },
                    meta: {},
                }),
                '*': () => ({ data: [], meta: { total: 0 } }),
            },
        });

        await vi.waitFor(() => expect(wrapper.findComponent(ARoleForm).exists()).toBe(true), { timeout: 10_000 });
        expect(wrapper.find('h1').text()).toEqual('editor');

        const form = wrapper.findComponent(ARoleForm);

        await form.find('input').setValue('publisher');
        await flushPromises();
        await form.find('form').trigger('submit');

        await vi.waitFor(() => expect(form.emitted('updated')).toHaveLength(1));
        await flushPromises();

        expect(show).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success' }));
        expect(wrapper.find('h1').text()).toEqual('publisher');

        wrapper.unmount();
    });
});
