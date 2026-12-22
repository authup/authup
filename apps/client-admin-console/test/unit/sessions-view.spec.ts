/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import {
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { mountPage, warmRecordViews } from '../utils/index.ts';

const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const SESSION_ID = '3c2b1a09-8f7e-4d6c-8b5a-493827161504';

const show = vi.hoisted(() => vi.fn());

vi.mock('../../../../packages/client-web-admin/src/composables/toast.ts', () => ({ useToast: () => ({ show }) }));

vi.mock('@vuecs/overlays', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useAlertDialog: () => async () => true,
}));

/** Opens a user's sessions and logs it out everywhere, the server answering with `revoke`. */
async function revokeAll(revoke: () => unknown) {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async () => undefined);

    const { wrapper } = await mountPage(`/users/${USER_ID}/security/sessions`, {
        [`GET /users/${USER_ID}`]: () => ({ data: { id: USER_ID, name: 'alice' }, meta: {} }),
        'GET /sessions': () => ({
            data: [{
                id: SESSION_ID,
                userId: USER_ID,
                ipAddress: '127.0.0.1',
                createdAt: '2026-01-01T00:00:00.000Z',
                expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
            }],
            meta: {
                total: 1,
                limit: 10,
                offset: 0,
            },
        }),
        'DELETE /sessions': revoke,
        '*': () => ({
            data: [],
            meta: {
                total: 0,
                limit: 10,
                offset: 0,
            },
        }),
    });

    await vi.waitFor(() => expect(wrapper.find('[data-sessions-revoke-all]').exists()).toBe(true), { timeout: 10_000 });
    await vi.waitFor(() => expect(wrapper.find('[data-sessions-revoke-all]').attributes('disabled')).toBeUndefined());

    await wrapper.find('[data-sessions-revoke-all]').trigger('click');

    return wrapper;
}

describe('user sessions view', () => {
    beforeAll(warmRecordViews, 30_000);

    afterEach(() => {
        vi.restoreAllMocks();
        show.mockClear();
        document.body.innerHTML = '';
    });

    it('should confirm logging out everywhere with the revoked count', async () => {
        const wrapper = await revokeAll(() => ({ count: 2 }));

        await vi.waitFor(() => expect(show).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success' })));
        expect(show.mock.calls[0][0].body).toContain('2');

        wrapper.unmount();
    });

    it('should report a refused logout through the page, once', async () => {
        const wrapper = await revokeAll(() => {
            throw new Error('forbidden');
        });

        await vi.waitFor(() => expect(show).toHaveBeenCalledWith(expect.objectContaining({ variant: 'warning' })));
        expect(show).toHaveBeenCalledTimes(1);

        wrapper.unmount();
    });
});
