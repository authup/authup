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

vi.mock('../../../../packages/client-web-admin/src/composables/toast.ts', () => ({ useToast: () => ({ show: vi.fn() }) }));

const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const ACTIVITY_URL = `/users/${USER_ID}/activity`;

function allow(names: string[] | 'all') {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx: PermissionEvaluationContext) => {
        const requested = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

        const granted = names === 'all' || requested.some((name) => names.includes(name as string));

        if (!granted) {
            throw new Error('denied');
        }
    });
}

async function mountActivity(path: string = ACTIVITY_URL, events?: Record<string, unknown>[]) {
    const mounted = await mountPage(path, {
        [`GET /users/${USER_ID}`]: () => ({
            data: {
                id: USER_ID,
                name: 'alice',
                displayName: 'Alice',
            },
            meta: {},
        }),
        'GET /events': () => ({
            data: events ?? [{
                id: 'e1',
                name: 'update',
                scope: 'user',
                refType: 'user',
                refId: USER_ID,
                createdAt: '2026-01-01T00:00:00.000Z',
            }],
            meta: {
                total: events ? events.length : 1,
                limit: 10,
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

    return mounted;
}

type Mounted = Awaited<ReturnType<typeof mountActivity>>;

function eventReads(mounted: Mounted) {
    return mounted.httpClient.requests
        .filter((request) => request.method === 'GET' &&
            new URL(request.url, 'http://localhost').pathname === '/events')
        .map((request) => decodeURIComponent(new URL(request.url, 'http://localhost').search));
}

describe('activity tab on /users/:id', () => {
    beforeAll(warmRecordViews, 30_000);

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should list the events about the user and those it performed, newest first', async () => {
        allow('all');

        const mounted = await mountActivity();

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        const read = eventReads(mounted).pop() as string;

        expect(read).toContain(`or(and(eq(references.refType,'user'),eq(references.refId,'${USER_ID}')),and(eq(actorType,'user'),eq(actorId,'${USER_ID}')))`);
        expect(read).toContain('sort=-createdAt');
        expect(mounted.wrapper.find('a[href="/events/e1"]').exists()).toBe(true);
        expect(mounted.wrapper.find('[data-record-views]').exists()).toBe(false);

        mounted.wrapper.unmount();
    });

    it('should not scope record activity by realm', async () => {
        allow('all');

        const mounted = await mountActivity();

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        expect(eventReads(mounted).pop() as string).not.toContain('realmId');

        mounted.wrapper.unmount();
    });

    it('should list only the changes to the user under the changes filter', async () => {
        allow('all');

        const mounted = await mountActivity(`${ACTIVITY_URL}?involvement=changes`);

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        const read = eventReads(mounted).pop() as string;

        expect(read).toContain(`eq(references.refId,'${USER_ID}')`);
        expect(read).not.toContain('actorType');

        mounted.wrapper.unmount();
    });

    it('should narrow the changes by who performed them', async () => {
        allow('all');

        const mounted = await mountActivity(`${ACTIVITY_URL}?involvement=changes&actor=user&performer=${USER_ID}`);

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        const read = eventReads(mounted).pop() as string;

        expect(read).toContain(`eq(references.refId,'${USER_ID}')`);
        expect(read).toContain(`eq(actorId,'${USER_ID}')`);

        mounted.wrapper.unmount();
    });

    it('should list only what the user performed under the actions filter, ignoring a performer', async () => {
        allow('all');

        const other = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
        const mounted = await mountActivity(`${ACTIVITY_URL}?involvement=actions&actor=client&performer=${other}`);

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        const read = eventReads(mounted).pop() as string;

        expect(read).toContain("eq(actorType,'user')");
        expect(read).toContain(`eq(actorId,'${USER_ID}')`);
        expect(read).not.toContain('references.');
        expect(read).not.toContain(other);
        expect(read).not.toContain("'client'");

        mounted.wrapper.unmount();
    });

    it('should compose the event rail filter with the subject filter', async () => {
        allow('all');

        const mounted = await mountActivity(`${ACTIVITY_URL}?event=update`);

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        const read = eventReads(mounted).pop() as string;

        expect(read).toContain(`eq(references.refId,'${USER_ID}')`);
        expect(read).toContain("eq(name,'update')");

        mounted.wrapper.unmount();
    });

    it('should ignore the reference type filter and hide its field unless listing actions', async () => {
        allow('all');

        for (const query of ['ref=session', 'involvement=changes&ref=session']) {
            const mounted = await mountActivity(`${ACTIVITY_URL}?${query}`);

            await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
            await flushPromises();

            expect(eventReads(mounted).pop()).not.toContain('refType,\'session\'');
            // only the table header names it, the rail field is absent
            expect(mounted.wrapper.text().split('Reference')).toHaveLength(2);

            mounted.wrapper.unmount();
        }
    });

    it('should apply the reference type filter when listing actions', async () => {
        allow('all');

        const mounted = await mountActivity(`${ACTIVITY_URL}?involvement=actions&ref=session`);

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        expect(eventReads(mounted).pop()).toContain('eq(refType,\'session\')');
        expect(mounted.wrapper.text().split('Reference').length).toBeGreaterThan(2);

        mounted.wrapper.unmount();
    });

    it('should list only the changes of a record that cannot act, without the activity filter', async () => {
        allow('all');

        const ROLE_ID = '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d';
        const mounted = await mountPage(`/roles/${ROLE_ID}/activity?involvement=actions`, {
            [`GET /roles/${ROLE_ID}`]: () => ({ data: { id: ROLE_ID, name: 'admin' }, meta: {} }),
            '*': () => ({
                data: [],
                meta: {
                    total: 0,
                    limit: 10,
                    offset: 0,
                },
            }),
        });

        await vi.waitFor(() => expect(eventReads(mounted).length).toBeGreaterThan(0), { timeout: 10_000 });
        await flushPromises();

        const read = eventReads(mounted).pop() as string;

        expect(read).toContain(`eq(references.refId,'${ROLE_ID}')`);
        expect(read).not.toContain('actorId');
        expect(mounted.wrapper.text()).not.toContain('Actions performed');

        mounted.wrapper.unmount();
    });

    it('should render no Activity tab without EVENT_READ', async () => {
        allow([PermissionName.USER_UPDATE]);

        const mounted = await mountActivity(`/users/${USER_ID}`);

        await vi.waitFor(() => expect(mounted.wrapper.find('[data-record-tabs]').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        const tabs = mounted.wrapper.findAll('[data-record-tabs] a').map((el) => el.text());

        expect(tabs).not.toContain('Activity');
        expect(eventReads(mounted)).toHaveLength(0);

        mounted.wrapper.unmount();
    });

    it('should show the five newest events as a recent activity panel on the overview', async () => {
        allow('all');

        const mounted = await mountActivity(`/users/${USER_ID}`);

        await vi.waitFor(() => expect(mounted.wrapper.find('[data-record-summary="events"]').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        const read = eventReads(mounted)[0];

        expect(read).toContain("eq(references.refType,'user')");
        expect(read).toContain(`eq(actorId,'${USER_ID}')`);
        expect(read).toContain('sort=-createdAt');
        expect(read).toMatch(/limit\]?=5/);

        const panel = mounted.wrapper.find('[data-record-summary="events"]');

        expect(panel.text()).toContain('Recent activity');
        expect(panel.find('a[data-summary-all]').attributes('href')).toEqual(`/users/${USER_ID}/activity/events`);

        mounted.wrapper.unmount();
    });

    it('should name only the newest event and when it happened on the activity card', async () => {
        allow('all');

        const event = (id: string, createdAt: string) => ({
            id,
            name: 'update',
            scope: 'user',
            refType: 'user',
            refId: USER_ID,
            createdAt,
        });

        const mounted = await mountActivity(`/users/${USER_ID}`, [
            event('e2', '2026-01-02T00:00:00.000Z'),
            event('e1', '2026-01-01T00:00:00.000Z'),
        ]);

        const panel = () => mounted.wrapper.find('[data-record-summary="events"]');

        await vi.waitFor(() => expect(panel().find('[data-count-timestamp]').exists()).toBe(true), { timeout: 10_000 });

        const subtitle = panel().find('[data-count-subtitle]').text();

        expect(subtitle).not.toContain(',');
        expect(panel().find('[data-count-total]').text()).toEqual('2');

        mounted.wrapper.unmount();
    });
});
