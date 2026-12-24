/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import { ARolesView } from '@authup/client-web-components';
import { VCBreadcrumb } from '@vuecs/navigation';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import RolesList from '../../src/pages/roles/list.vue';
import { mountAdminPage } from '../utils/index.ts';

const show = vi.hoisted(() => vi.fn());

vi.mock('../../src/composables/toast.ts', () => ({ useAdminToast: () => ({ show }) }));

const WAIT = { timeout: 10_000 };

async function mountRoles() {
    const mounted = await mountAdminPage('/roles', { handlers: { '*': () => ({ data: [], meta: { total: 0 } }) } });

    await vi.waitFor(() => expect(mounted.wrapper.findComponent(ARolesView).exists()).toBe(true), WAIT);

    return mounted;
}

describe('src/pages/CollectionShell.vue', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        show.mockReset();
    });

    it('names the section in the breadcrumb and the title', async () => {
        const { wrapper } = await mountRoles();

        expect(wrapper.findComponent(VCBreadcrumb).props()).toMatchObject({
            items: [
                { to: '/' },
                { label: 'Roles', to: '/roles' },
            ],
        });
        expect(wrapper.find('h1').text()).toEqual('Roles');

        wrapper.unmount();
    });

    it('confirms a deletion and reports a failure', async () => {
        const { wrapper } = await mountRoles();

        wrapper.findComponent(ARolesView).vm.$emit('deleted', { id: 'r1', name: 'editor' });

        await vi.waitFor(() => expect(show).toHaveBeenCalledWith({
            variant: 'success',
            body: expect.stringMatching(/Role.*editor/),
        }));

        wrapper.findComponent(RolesList).vm.$emit('failed', new Error('broken'));

        await vi.waitFor(() => expect(show).toHaveBeenLastCalledWith(expect.objectContaining({ variant: 'warning' })));

        wrapper.unmount();
    });

    it.each([
        { granted: true, disabled: undefined },
        { granted: false, disabled: 'true' },
    ])('offers adding by the create permission ($granted)', async ({ granted, disabled }) => {
        const evaluate = vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async () => {
            if (!granted) {
                throw new Error('denied');
            }
        });

        const { wrapper } = await mountRoles();

        await vi.waitFor(() => {
            expect(evaluate).toHaveBeenCalled();
            expect(wrapper.find('a[href="/roles/add"]').attributes('aria-disabled')).toEqual(disabled);
        }, WAIT);

        wrapper.unmount();
    });
});
