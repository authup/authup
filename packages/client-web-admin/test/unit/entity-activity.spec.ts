/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import { buildQueryString } from '@authup/core-http-kit';
import { h } from 'vue';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { EntityEventStatsLoadFn, EntityStatsLoadQuery } from '../../src/index.ts';
import { AEntityActivity } from '../../src/index.ts';
import { mountAdminPage, mountWithAdminContext } from '../utils/index.ts';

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

describe('the activity boxes of an app with events of its own', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should count the events the app reads and follow their retention', async () => {
        const checked : string[] = [];

        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async ({ name }) => {
            checked.push(...[name].flat());
        });

        const queries : EntityStatsLoadQuery[] = [];
        const loadEvents : EntityEventStatsLoadFn = async (query) => {
            queries.push(query);

            return {
                data: [
                    { name: 'created', count: 11 },
                    { name: 'created', count: 2 },
                    { name: 'removed', count: 17 },
                    { name: 'deleted', count: 99 },
                ],
                meta: {
                    total: 0,
                    retentionDays: 7,
                },
            };
        };

        const { wrapper, httpClient } = await mountWithAdminContext({
            render: () => h(AEntityActivity, {
                type: 'project',
                load: async () => ({ data: [], meta: { total: 42 } }),
                loadEvents,
                eventFilters: { scope: 'domain' },
                eventNames: { deleted: 'removed' },
                eventCoverage: (meta) => ({ retentionDays: meta.retentionDays }),
                eventPermission: 'project_event_read',
            }),
        });

        await vi.waitFor(() => expect(wrapper.text()).toContain('Deleted'));

        const values = wrapper.findAllComponents({ name: 'VCStatCard' }).map((card) => card.props('value'));

        expect(values).toEqual(['42', '13', '0', '17']);
        expect(checked).toContain('project_event_read');
        expect(checked).not.toContain('event_read');

        const query = decodeURIComponent(buildQueryString(queries[0]!));

        expect(query).toContain("eq(scope,'domain')");
        expect(query).toContain("eq(refType,'project')");
        expect(httpClient.requests.some((request) => `${request.url}`.includes('/events/'))).toBe(false);

        const disabled = wrapper.findAll('[role="radio"]')
            .filter((radio) => radio.attributes('disabled') !== undefined)
            .map((radio) => radio.text());

        expect(disabled).toEqual(['Last 30 days', 'Last 90 days']);

        wrapper.unmount();
    });
});
