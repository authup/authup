/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import { VCBreadcrumb } from '@vuecs/navigation';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { mountAdminPage } from '../../utils/index.ts';

const EVENT_ID = '01a23142-3eca-7c60-9ad7-d730af719b16';

const WAIT = { timeout: 10_000 };

const event = {
    id: EVENT_ID,
    scope: 'identity',
    name: 'loginFailed',
    refType: null,
    refId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
};

const mountPage = (path: string, fails = false) => mountAdminPage(path, {
    base: '/admin',
    breadcrumbRoot: { label: 'Admin', url: '/' },
    handlers: {
        'GET /events': () => ({
            data: [event],
            meta: {
                total: 1,
                limit: 10,
                offset: 0,
            },
        }),
        [`GET /events/${EVENT_ID}`]: () => {
            if (fails) {
                throw new Error('not found');
            }

            return { data: event, meta: {} };
        },
        '*': () => ({ data: [], meta: { total: 0 } }),
    },
});

describe('events pages', () => {
    beforeEach(() => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async () => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('mounts the events list under a base, with every link under it', async () => {
        const { wrapper } = await mountPage('/admin/events');
        const hrefs = () => wrapper.findAll('a').map((el) => el.attributes('href'));

        await vi.waitFor(() => expect(hrefs()).toContain(`/admin/events/${EVENT_ID}`), WAIT);
        expect(wrapper.find('h1').text()).toContain('Events');
        expect(hrefs().filter((href) => href && !href.startsWith('/admin') && href !== '/')).toEqual([]);

        wrapper.unmount();
    });

    it('opens a record under the base', async () => {
        const { wrapper } = await mountPage(`/admin/events/${EVENT_ID}`);

        await vi.waitFor(() => expect(wrapper.findComponent(VCBreadcrumb).props()).toMatchObject({
            items: [
                { label: 'Admin', to: '/' },
                { label: 'Events', to: '/admin/events' },
                { to: `/admin/events/${EVENT_ID}` },
            ],
        }), WAIT);

        wrapper.unmount();
    });

    it('lands on the list under the base when the record cannot be loaded', async () => {
        const { wrapper, router } = await mountPage(`/admin/events/${EVENT_ID}`, true);

        await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual('/admin/events'), WAIT);

        wrapper.unmount();
    });
});
