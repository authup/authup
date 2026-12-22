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
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { h } from 'vue';
import RecordSummaries from '../../src/record/RecordSummaries.vue';
import RecordSummary from '../../src/record/RecordSummary.vue';
import {
    adminSections,
    defineAdminSection,
    findAdminSection,
    pickAdminSections,
} from '../../src/sections/index.ts';
import { mountRecord, mountWithAdminContext, warmRecordViews } from '../utils/index.ts';

const show = vi.hoisted(() => vi.fn());

vi.mock('../../src/composables/toast.ts', () => ({ useAdminToast: () => ({ show }) }));

const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';

function allow(names: string[] | 'all') {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx: PermissionEvaluationContext) => {
        const requested = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

        const none = names !== 'all' && requested.every((name) => !names.includes(name as string));

        if (none) {
            throw new Error('denied');
        }
    });
}

function collection(data: Record<string, unknown>[], total: number) {
    return {
        data,
        meta: {
            total,
            limit: 5,
            offset: 0,
        },
    };
}

async function mountOverview(handlers: Record<string, () => unknown> = {}) {
    const mounted = await mountRecord(`/users/${USER_ID}`, {
        'GET /user-roles': () => collection(
            ['a', 'b', 'c', 'd', 'e'].map((name) => ({ id: name, role: { id: name, name: `role-${name}` } })),
            7,
        ),
        'GET /user-permissions': () => collection([], 0),
        'GET /sessions': () => collection([{
            id: 's1',
            ipAddress: '10.0.0.1',
            userAgent: 'Firefox',
        }], 1),
        '*': () => collection([], 0),
        ...handlers,
    });

    await flushPromises();
    await flushPromises();

    return mounted;
}

describe('overview summary panels on /users/:id', () => {
    beforeAll(warmRecordViews, 30_000);

    beforeEach(() => {
        show.mockClear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should read the roles junction with a limit of five and show the total', async () => {
        allow('all');

        const mounted = await mountOverview();

        const read = mounted.httpClient.requests
            .filter((request) => request.method === 'GET' && request.url.startsWith('user-roles'))
            .map((request) => new URL(request.url, 'http://localhost').searchParams)[0];

        expect(read.get('page[limit]') ?? read.get('limit')).toEqual('5');
        expect(read.get('include')).toEqual('role');
        expect(read.get('sort')).toEqual('role.name');

        const panel = mounted.wrapper.find('[data-record-summary="roles"]');

        expect(panel.find('[data-count-total]').text()).toEqual('7');
        expect(panel.find('[data-count-subtitle]').text()).toContain('role-a');

        mounted.wrapper.unmount();
    });

    it('should link View all to the tab with the view preselected', async () => {
        allow('all');

        const mounted = await mountOverview();

        const link = mounted.wrapper.find('[data-record-summary="roles"] a[data-summary-all]');

        expect(link.attributes('href')).toEqual(`/users/${USER_ID}/access/roles`);
        // the accessible name is the visible content, count included
        expect(link.attributes('aria-label')).toBeUndefined();

        mounted.wrapper.unmount();
    });

    it('should render no panel for a view the actor may not see', async () => {
        allow([PermissionName.USER_ROLE_READ]);

        const mounted = await mountOverview();

        expect(mounted.wrapper.find('[data-record-summary="sessions"]').exists()).toBe(false);
        expect(mounted.wrapper.find('[data-record-summary="roles"]').exists()).toBe(true);

        mounted.wrapper.unmount();
    });

    it('should show a permitted non-junction panel', async () => {
        allow([PermissionName.SESSION_READ]);

        const mounted = await mountOverview();

        const panel = mounted.wrapper.find('[data-record-summary="sessions"]');

        expect(panel.exists()).toBe(true);
        expect(panel.text()).toContain('Firefox');

        mounted.wrapper.unmount();
    });

    it('should load nothing and show no panel without the read permissions', async () => {
        allow([]);

        const mounted = await mountOverview();

        const urls = mounted.httpClient.requests.map((request) => request.url);

        expect(urls.some((url) => url.startsWith('user-roles') || url.startsWith('user-permissions'))).toBe(false);
        expect(mounted.wrapper.find('[data-record-summary="roles"]').exists()).toBe(false);
        expect(mounted.wrapper.find('[data-record-summary="permissions"]').exists()).toBe(false);

        mounted.wrapper.unmount();
    });

    it('should render the panel without items and raise no toast when the load fails', async () => {
        allow('all');

        const mounted = await mountOverview({
            'GET /user-roles': () => {
                throw new Error('boom');
            },
        });

        const panel = mounted.wrapper.find('[data-record-summary="roles"]');

        expect(panel.exists()).toBe(true);
        expect(panel.find('[data-count-subtitle]').exists()).toBe(false);
        expect(panel.find('[data-count-total]').text()).not.toEqual('0');
        expect(show).not.toHaveBeenCalled();

        mounted.wrapper.unmount();
    });

    it('renders no card for a view removed from the section', async () => {
        allow('all');

        const users = findAdminSection(adminSections, 'users')!;

        const { wrapper } = await mountWithAdminContext({ render: () => h(RecordSummaries, { section: 'users', entityId: USER_ID }) }, {
            sections: [defineAdminSection({
                ...users,
                views: users.views!.filter((view) => view.key !== 'authenticators'),
            })],
            handlers: { '*': () => collection([], 0) },
        });

        expect(wrapper.find('[data-record-summary="roles"]').exists()).toBe(true);
        expect(wrapper.find('[data-record-summary="authenticators"]').exists()).toBe(false);

        wrapper.unmount();
    });

    it('renders a summary of an unmounted section without a link', async () => {
        const [view] = findAdminSection(adminSections, 'roles')!.views!;

        const { wrapper } = await mountWithAdminContext({
            render: () => h(RecordSummary, {
                view,
                section: 'roles',
                entityId: 'r1',
            }),
        }, {
            sections: pickAdminSections(adminSections, ['users']),
            handlers: { '*': () => collection([], 3) },
        });

        expect(wrapper.find('[data-count-total]').text()).toEqual('3');
        expect(wrapper.find('a').exists()).toBe(false);

        wrapper.unmount();
    });
});
