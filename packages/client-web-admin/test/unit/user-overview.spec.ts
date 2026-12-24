/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { mountAdminPage } from '../utils/index.ts';

vi.mock('@vuecs/overlays', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useToast: () => ({ add: vi.fn() }),
}));

const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';

async function mountOverview() {
    const mounted = await mountAdminPage(`/users/${USER_ID}`, {
        handlers: {
            [`GET /users/${USER_ID}`]: () => ({
                data: {
                    id: USER_ID,
                    name: 'alice',
                    realmId: '9b2da478-4e64-43f7-899d-06f3b717e3a9',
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
        },
    });

    await flushPromises();

    return mounted;
}

describe('user overview', () => {
    beforeEach(() => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async () => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('should offer the password change as its own section after the update button', async () => {
        const { wrapper } = await mountOverview();

        await vi.waitFor(() => expect(wrapper.find('[data-password-open]').exists()).toBe(true), { timeout: 10_000 });

        const html = wrapper.html();

        expect(html.indexOf('data-password-open')).toBeGreaterThan(html.lastIndexOf('type="submit"'));
        expect(wrapper.find('form [data-password-open]').exists()).toBe(false);
        expect(document.querySelector('input[autocomplete="new-password"]')).toBeNull();

        wrapper.unmount();
    });

    it('should open the password form in a dialog', async () => {
        const { wrapper } = await mountOverview();

        await vi.waitFor(() => expect(wrapper.find('[data-password-open]').exists()).toBe(true), { timeout: 10_000 });
        await wrapper.find('[data-password-open]').trigger('click');
        await flushPromises();

        await vi.waitFor(() => expect(document.querySelector('[role="dialog"] input[autocomplete="new-password"]')).not.toBeNull(), { timeout: 10_000 });

        wrapper.unmount();
    });
});
