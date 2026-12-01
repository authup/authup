/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { PermissionEvaluationContext } from '@authup/access';
import { PermissionName } from '@authup/core-kit';
import { flushPromises } from '@vue/test-utils';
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
const ROLE_ID = '8b2eac74-5d30-4e4f-9c91-30405e6d7c82';
const CLIENT_ID = '9c3fbd85-6e41-4f50-8da2-41516f7e8d93';

function allow(names: string[] | 'all') {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx: PermissionEvaluationContext) => {
        const requested = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

        const denied = names !== 'all' && requested.every((name) => !names.includes(name as string));

        if (denied) {
            throw new Error('denied');
        }
    });
}

async function mountEffective(path = `/users/${USER_ID}/access/effective`) {
    const mounted = await mountPage(path, {
        [`GET /users/${USER_ID}`]: () => ({
            data: {
                id: USER_ID,
                name: 'alice',
                displayName: 'Alice',
            },
            meta: {},
        }),
        [`GET /users/${USER_ID}/permissions/@effective`]: () => ({
            data: [
                {
                    permission: {
                        id: 'p1', 
                        name: 'custom_read', 
                        clientId: CLIENT_ID, 
                    },
                    sources: [{ type: 'direct' }],
                    realmScope: 'own',
                },
                {
                    permission: { id: 'p2', name: 'custom_write' },
                    sources: [
                        { type: 'direct' },
                        {
                            type: 'role',
                            role: {
                                id: ROLE_ID,
                                name: 'admin',
                                displayName: null,
                                realmId: null,
                                clientId: null,
                            },
                        },
                    ],
                    realmScope: 'any',
                },
            ],
            meta: { total: 2 },
        }),
        'GET /clients': () => ({
            data: [{
                id: CLIENT_ID, 
                name: 'portal', 
                displayName: 'Portal', 
            }],
            meta: {
                total: 1,
                limit: 50,
                offset: 0,
            },
        }),
        '*': () => ({
            data: [],
            meta: {
                total: 0,
                limit: 10,
                offset: 0,
            },
        }),
    });

    await flushPromises();

    return mounted;
}

function rows(wrapper: Awaited<ReturnType<typeof mountEffective>>['wrapper']) {
    return wrapper.findAll('[data-view="effective"] tbody tr');
}

describe('effective permissions view', () => {
    beforeAll(warmRecordViews, 30_000);

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should list one row per permission with its sources', async () => {
        allow('all');

        const { wrapper } = await mountEffective();

        await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(2), { timeout: 10_000 });

        const second = rows(wrapper)[1];

        expect(second.text()).toContain('custom_write');
        expect(second.text()).toContain('Direct');
        expect(second.find(`a[href="/roles/${ROLE_ID}"]`).text()).toContain('admin');

        wrapper.unmount();
    });

    it('should name the owning client and link to it', async () => {
        allow('all');

        const { wrapper } = await mountEffective();

        await vi.waitFor(() => expect(rows(wrapper)[0]?.find(`a[href="/clients/${CLIENT_ID}"]`).exists()).toBe(true), { timeout: 10_000 });
        expect(rows(wrapper)[0].find(`a[href="/clients/${CLIENT_ID}"]`).text()).toContain('Portal');

        wrapper.unmount();
    });

    it('should filter rows by the search text', async () => {
        allow('all');

        const { wrapper } = await mountEffective();

        await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(2), { timeout: 10_000 });

        await wrapper.find('[data-view="effective"] input[type="search"]').setValue('write');
        await flushPromises();

        expect(rows(wrapper)).toHaveLength(1);
        expect(rows(wrapper)[0].text()).toContain('custom_write');

        wrapper.unmount();
    });

    it('should hide the view without PERMISSION_CHECK', async () => {
        allow([PermissionName.USER_UPDATE, PermissionName.USER_ROLE_READ]);

        const { wrapper } = await mountEffective(`/users/${USER_ID}/access/roles`);

        await vi.waitFor(() => expect(wrapper.findAll('[data-record-views] a').map((el) => el.text())).toEqual(['Roles']), { timeout: 10_000 });

        wrapper.unmount();
    });
});
