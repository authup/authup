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

vi.mock('../../src/composables/toast.ts', () => ({ useToast: () => ({ show: vi.fn() }) }));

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

    it('should list the events referencing the user, newest first', async () => {
        allow('all');

        const mounted = await mountActivity();

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        const read = eventReads(mounted).pop() as string;

        expect(read).toContain("eq(references.refType,'user')");
        expect(read).toContain(`eq(references.refId,'${USER_ID}')`);
        expect(read).toContain('sort=-createdAt');
        expect(mounted.wrapper.find('a[href="/events/e1"]').exists()).toBe(true);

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

    it('should narrow the changes by who performed them', async () => {
        allow('all');

        const mounted = await mountActivity(`${ACTIVITY_URL}/changes?actor=user&performer=${USER_ID}`);

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        expect(eventReads(mounted).pop() as string).toContain(`eq(actorId,'${USER_ID}')`);

        mounted.wrapper.unmount();
    });

    it('should ignore the performer in actions mode', async () => {
        allow('all');

        const other = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
        const mounted = await mountActivity(`${ACTIVITY_URL}/actions?actor=user&performer=${other}`);

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        expect(eventReads(mounted).pop() as string).not.toContain(other);

        mounted.wrapper.unmount();
    });

    it('should list the events the user performed in actions mode', async () => {
        allow('all');

        const mounted = await mountActivity(`${ACTIVITY_URL}/actions`);

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        const read = eventReads(mounted).pop() as string;

        expect(read).toContain("eq(actorType,'user')");
        expect(read).toContain(`eq(actorId,'${USER_ID}')`);
        expect(read).not.toContain('references.');

        mounted.wrapper.unmount();
    });

    it('should compose the event rail filter with the base filter', async () => {
        allow('all');

        const mounted = await mountActivity(`${ACTIVITY_URL}?event=update`);

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        const read = eventReads(mounted).pop() as string;

        expect(read).toContain(`eq(references.refId,'${USER_ID}')`);
        expect(read).toContain("eq(name,'update')");

        mounted.wrapper.unmount();
    });

    it('should ignore the resource type filter and hide its field in changes mode', async () => {
        allow('all');

        const mounted = await mountActivity(`${ACTIVITY_URL}?ref=session`);

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        expect(eventReads(mounted).pop()).not.toContain('refType,\'session\'');
        // only the table header names it, the rail field is absent
        expect(mounted.wrapper.text().split('Reference')).toHaveLength(2);
        // and a stray ?ref is no active filter there
        expect(mounted.wrapper.find('[data-action="reset"]').attributes('disabled')).toBeDefined();

        mounted.wrapper.unmount();
    });

    it('should apply the resource type filter in actions mode', async () => {
        allow('all');

        const mounted = await mountActivity(`${ACTIVITY_URL}/actions?ref=session`);

        await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        expect(eventReads(mounted).pop()).toContain('eq(refType,\'session\')');
        expect(mounted.wrapper.text().split('Reference').length).toBeGreaterThan(2);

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

        await vi.waitFor(() => expect(mounted.wrapper.find('[data-record-summary="changes"]').exists()).toBe(true), { timeout: 10_000 });
        await flushPromises();

        const read = eventReads(mounted)[0];

        expect(read).toContain("eq(references.refType,'user')");
        expect(read).toContain('sort=-createdAt');
        expect(read).toMatch(/limit\]?=5/);

        const panel = mounted.wrapper.find('[data-record-summary="changes"]');

        expect(panel.text()).toContain('Recent activity');
        expect(panel.find('a[data-summary-all]').attributes('href')).toEqual(`/users/${USER_ID}/activity/changes`);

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

        const panel = () => mounted.wrapper.find('[data-record-summary="changes"]');

        await vi.waitFor(() => expect(panel().find('[data-count-timestamp]').exists()).toBe(true), { timeout: 10_000 });

        const subtitle = panel().find('[data-count-subtitle]').text();

        expect(subtitle).not.toContain(',');
        expect(panel().find('[data-count-total]').text()).toEqual('2');

        mounted.wrapper.unmount();
    });
});
