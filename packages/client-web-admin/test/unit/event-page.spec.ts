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

const EVENT_ID = '01a23142-3eca-7c60-9ad7-d730af719b16';
const USER_ID = '3efde245-0b3d-4179-995a-a8cdde64827a';
const ATTRIBUTE_ID = 'e109cc40-b0f0-43de-af27-809261fc7446';
const SESSION_ID = '01a2313c-e4ec-7623-bdff-f60dc4ff5a66';

const EVENT = {
    id: EVENT_ID,
    scope: 'entity',
    name: 'updated',
    refType: 'userAttribute',
    refId: ATTRIBUTE_ID,
    clientId: null,
    sessionId: SESSION_ID,
    actorType: 'user',
    actorId: USER_ID,
    actorName: 'admin',
    requestPath: `/user-attributes/${ATTRIBUTE_ID}`,
    requestMethod: 'POST',
    requestIpAddress: '127.0.0.1',
    requestUserAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    realmId: null,
    data: { diff: { value: { previous: 'light', next: 'dark' } } },
    expiring: true,
    expiresAt: '2026-12-08T10:59:14.762Z',
    createdAt: '2026-12-01T10:59:14.000Z',
};

const REFERENCES = [
    {
        id: 'r1',
        eventId: EVENT_ID,
        refType: 'user',
        refId: USER_ID,
    },
    {
        id: 'r2',
        eventId: EVENT_ID,
        refType: 'userAttribute',
        refId: ATTRIBUTE_ID,
    },
];

async function mountEvent(
    user: () => unknown = () => ({ data: { id: USER_ID, name: 'admin' }, meta: {} }),
    event: Record<string, unknown> = EVENT,
) {
    const mounted = await mountAdminPage(`/events/${EVENT_ID}`, {
        handlers: {
            [`GET /events/${EVENT_ID}`]: () => ({ data: event, meta: {} }),
            'GET /events': () => ({
                data: [{ ...event, references: REFERENCES }],
                meta: {
                    total: 1,
                    limit: 1,
                    offset: 0,
                },
            }),
            [`GET /users/${USER_ID}`]: user,
        },
    });

    await flushPromises();

    return mounted;
}

describe('event page', () => {
    beforeEach(() => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async () => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('should show what an update changed, field by field', async () => {
        const { wrapper } = await mountEvent();

        await vi.waitFor(() => expect(wrapper.find('[data-event-changes]').exists()).toBe(true), { timeout: 10_000 });

        const cells = wrapper.findAll('[data-event-changes] tbody td').map((cell) => cell.text());

        expect(cells).toEqual(['value', 'light', 'dark']);

        wrapper.unmount();
    });

    it('should head the page with the named record from its first render', async () => {
        const { promise: held, resolve: release } = Promise.withResolvers<void>();

        const { wrapper } = await mountEvent(
            async () => {
                await held;

                return { data: { id: USER_ID, name: 'admin' }, meta: {} };
            },
            {
                ...EVENT,
                refType: 'user',
                refId: USER_ID,
            },
        );

        // the heading waits for the name instead of showing the raw event first
        expect(wrapper.find('h1').exists()).toBe(false);

        release();

        await vi.waitFor(() => expect(wrapper.find('h1').exists()).toBe(true), { timeout: 10_000 });

        expect(wrapper.find('.a-sub-title').text()).toEqual('User · admin');

        wrapper.unmount();
    });

    it('should list every referenced record once, naming and linking the ones with a page', async () => {
        const { wrapper } = await mountEvent();

        await vi.waitFor(() => expect(wrapper.find(`[data-event-references] a[href="/users/${USER_ID}"]`).exists()).toBe(true), { timeout: 10_000 });

        const items = wrapper.findAll('[data-event-references] li');

        expect(items).toHaveLength(2);
        expect(wrapper.find(`[data-event-references] a[href="/users/${USER_ID}"]`).text()).toEqual('admin');
        // a user attribute has no page of its own: its id, unlinked
        expect(items[0]!.find('a').exists()).toBe(false);
        expect(items[0]!.text()).toContain(ATTRIBUTE_ID);

        wrapper.unmount();
    });

    it('should show the id, unlinked, of a referenced record the actor may not read', async () => {
        const { wrapper } = await mountEvent(() => {
            throw new Error('forbidden');
        });

        await vi.waitFor(() => expect(wrapper.findAll('[data-event-references] li')).toHaveLength(2), { timeout: 10_000 });

        expect(wrapper.find(`[data-event-references] a[href="/users/${USER_ID}"]`).exists()).toBe(false);
        expect(wrapper.find('[data-event-references]').text()).toContain(USER_ID);

        wrapper.unmount();
    });

    it('should link the actor and the session and describe the device', async () => {
        const { wrapper } = await mountEvent();

        await vi.waitFor(() => expect(wrapper.find('[data-event-actor]').exists()).toBe(true), { timeout: 10_000 });

        expect(wrapper.find(`[data-event-actor] a[href="/users/${USER_ID}"]`).text()).toEqual('admin');
        expect(wrapper.find(`[data-event-actor] a[href="/sessions/${SESSION_ID}"]`).exists()).toBe(true);
        expect(wrapper.find('[data-event-device]').text()).toEqual('Chrome 130 · Linux');
        expect(wrapper.find('[data-event-request]').text()).toContain(`POST /user-attributes/${ATTRIBUTE_ID}`);

        wrapper.unmount();
    });
});
