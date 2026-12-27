/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { mountAdminPage } from '../utils/index.ts';

vi.mock('../../src/composables/toast.ts', () => ({ useAdminToast: () => ({ show: vi.fn() }) }));

const empty = () => ({
    data: [],
    meta: {
        total: 0, 
        limit: 10, 
        offset: 0, 
    }, 
});
const stats = () => ({ data: [], meta: { total: 4 } });

async function mountList(path: string) {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async () => undefined);

    const { wrapper } = await mountAdminPage(path, {
        handlers: {
            [`GET ${path}/@stats`]: stats,
            'GET /events/@stats': stats,
            '*': empty,
        },
    });

    await vi.waitFor(() => expect(wrapper.text()).toContain('Total'), { timeout: 10_000 });

    return wrapper;
}

describe('the activity boxes of a list', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should count what was created for an entity with audit rows', async () => {
        const wrapper = await mountList('/users');

        await vi.waitFor(() => expect(wrapper.text()).toContain('Deleted'));

        wrapper.unmount();
    });

    it('should show the total alone for sessions, which no audit row records', async () => {
        const wrapper = await mountList('/sessions');

        await new Promise((resolve) => {
            setTimeout(resolve, 100);
        });

        expect(wrapper.text()).not.toContain('Deleted');

        wrapper.unmount();
    });
});
