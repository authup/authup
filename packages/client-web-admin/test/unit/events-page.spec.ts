/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AEvents } from '@authup/client-web-components';
import type { ListLoadFn } from '@authup/client-web-components';
import { fromDateInput } from '@vuecs/forms';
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

type Mounted = Awaited<ReturnType<typeof mountAdminPage>>;

const FROM = '2026-01-05';
const TO = '2026-01-12';

function mountEvents(total = 0, path = '/events') {
    return mountAdminPage(path, {
        handlers: {
        // echoes the window the way the API does, so the collection keeps it
            'GET /events': (request: { url: string }) => {
                const { searchParams } = new URL(request.url, 'http://fake.test');

                return {
                    data: [],
                    meta: {
                        total,
                        limit: Number(searchParams.get('page[limit]') ?? 10),
                        offset: Number(searchParams.get('page[offset]') ?? 0),
                    },
                };
            },
        },
    });
}

function gteBound(day: string) {
    return `gte(createdAt,'${fromDateInput(day, 'start')}')`;
}

function lteBound(day: string) {
    return `lte(createdAt,'${fromDateInput(day, 'end')}')`;
}

/** The decoded query string of the newest `GET /events`. */
function lastQuery(mounted: Mounted) : string {
    const requests = mounted.httpClient.requests.filter((request) => request.method === 'GET' &&
        new URL(request.url, 'http://fake.test').pathname === '/events');

    const request = requests[requests.length - 1];

    if (!request) {
        throw new Error('No events were requested.');
    }

    return decodeURIComponent(new URL(request.url, 'http://fake.test').search);
}

async function settle() {
    await flushPromises();
    await vi.runAllTimersAsync();
    await flushPromises();
}

async function setDay(mounted: Mounted, index: number, value: string) {
    const input = mounted.wrapper.findAll('input[type="date"]')[index];

    if (!input) {
        throw new Error('The date input does not exist.');
    }

    await input.setValue(value);
    await settle();
}

describe('events list page', () => {
    beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('should apply the reference type and actor filters together, with no activity filter', async () => {
        const mounted = await mountEvents(0, '/events?ref=session&actor=user');

        await settle();

        const query = lastQuery(mounted);

        expect(query).toContain("eq(refType,'session')");
        expect(query).toContain("eq(actorType,'user')");
        expect(mounted.wrapper.text()).not.toContain('Actions performed');
    });

    it('should bound createdAt by the chosen calendar days', async () => {
        const mounted = await mountEvents();

        expect(lastQuery(mounted)).not.toContain('createdAt,');

        await setDay(mounted, 0, FROM);
        await setDay(mounted, 1, TO);

        const query = lastQuery(mounted);

        expect(query).toContain(`and(in(realmId,null,null),${gteBound(FROM)},${lteBound(TO)})`);
        expect(query).toContain('sort=-createdAt');
    });

    it('should return to the first page when the range changes', async () => {
        const mounted = await mountEvents(100);

        // what the pagination footer hands the collection for page 2
        const collection = mounted.wrapper.findComponent(AEvents);

        await (collection.vm as unknown as { load: ListLoadFn }).load({ pagination: { offset: 10 } });
        await settle();

        expect(lastQuery(mounted)).toContain('page[offset]=10');

        await setDay(mounted, 0, FROM);

        const query = lastQuery(mounted);

        expect(query).toContain(gteBound(FROM));
        expect(query).not.toContain('page[offset]=10');
    });

    it('should drop a bound once its day is cleared', async () => {
        const mounted = await mountEvents();

        await setDay(mounted, 0, FROM);
        await setDay(mounted, 1, TO);
        await setDay(mounted, 0, '');

        const query = lastQuery(mounted);

        expect(query).not.toContain('gte(');
        expect(query).toContain(lteBound(TO));

        await setDay(mounted, 1, '');

        expect(lastQuery(mounted)).not.toContain('createdAt,');
    });

    it('should resolve a localized preset into both bounds', async () => {
        const mounted = await mountEvents();

        const presets = mounted.wrapper.findAll('button').filter((button) => button.text() === 'Last 7 days');

        expect(presets).toHaveLength(1);

        await presets[0]!.trigger('click');
        await settle();

        const query = lastQuery(mounted);

        expect(query).toContain('gte(createdAt,');
        expect(query).toContain('lte(createdAt,');
    });

    it('should keep a newer draft when an older search term reaches the route late', async () => {
        const mounted = await mountEvents();
        const gate = Promise.withResolvers<void>();
        let hold = false;

        mounted.router.beforeEach(() => (hold ? gate.promise : undefined));

        const search = mounted.wrapper.find('input[type="search"]');

        hold = true;
        await search.setValue('alice');
        await vi.advanceTimersByTimeAsync(400);

        // the navigation carrying `alice` waits in the guard while the visitor types on
        await search.setValue('alice b');
        hold = false;
        gate.resolve();
        await settle();

        expect((search.element as HTMLInputElement).value).toEqual('alice b');
        expect(mounted.router.currentRoute.value.query.q).toEqual('alice b');
    });

    it('should send a cleared search while an older term is still navigating', async () => {
        const mounted = await mountEvents();
        const gate = Promise.withResolvers<void>();
        let hold = false;

        mounted.router.beforeEach(() => (hold ? gate.promise : undefined));

        const search = mounted.wrapper.find('input[type="search"]');

        hold = true;
        await search.setValue('alice');
        await vi.advanceTimersByTimeAsync(400);

        // cleared while the navigation carrying `alice` still waits in the guard
        await search.setValue('');
        await vi.advanceTimersByTimeAsync(400);
        hold = false;
        gate.resolve();
        await settle();

        expect((search.element as HTMLInputElement).value).toEqual('');
        expect(mounted.router.currentRoute.value.query.q).toBeUndefined();
        expect(lastQuery(mounted)).not.toContain('alice');
    });

    it('should keep the search when the range changes', async () => {
        const mounted = await mountEvents();

        const search = mounted.wrapper.find('input[type="search"]');

        await search.setValue('login');
        await settle();

        expect(lastQuery(mounted)).toContain('contains(name,\'login\')');

        await setDay(mounted, 0, FROM);

        const query = lastQuery(mounted);

        expect(query).toContain('contains(name,\'login\')');
        expect(query).toContain(gteBound(FROM));
    });
});
