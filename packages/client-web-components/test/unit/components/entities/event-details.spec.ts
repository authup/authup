/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Event as EventEntity } from '@authup/core-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { Ref } from 'vue';
import { defineComponent, h, ref } from 'vue';
import AEventDetails from '../../../../src/components/entities/event/AEventDetails.vue';
import { loadEventReferenceNames } from '../../../../src/components/entities/event/index.ts';
import type { EventReferenceNames } from '../../../../src/components/entities/event/index.ts';
import { provideRecordLinkResolver } from '../../../../src/composables/record-link/index.ts';
import type { RecordLinkResolver } from '../../../../src/composables/record-link/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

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
    references: [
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
    ],
} as unknown as EventEntity;

// Upstream: tada5hi/vuecs#1823 (stand-in router link until VCLink renders a string `to` as href without one)
const RouterLink = defineComponent({
    props: { to: { type: String, required: true } },
    setup: (props, { slots }) => () => h('a', { href: props.to }, slots.default?.()),
});

/** Links a user, a client and a session to a page of its own; nothing else. */
const RESOLVER : RecordLinkResolver = (type, id) => (['user', 'client', 'session'].includes(type) ? `/${type}s/${id}` : undefined);

const mounted : { unmount: () => void }[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }
});

function mountDetails(
    handlers: FakeHandlerMap = { [`GET /users/${USER_ID}`]: () => ({ data: { id: USER_ID, name: 'admin' }, meta: {} }) },
    resolver: RecordLinkResolver | null = RESOLVER,
    names?: EventReferenceNames,
) {
    const host = defineComponent({
        setup() {
            if (resolver) {
                provideRecordLinkResolver(resolver);
            }

            return () => h(AEventDetails, { entity: EVENT, names });
        },
    });

    const result = mountKitComponent(host, {}, handlers, {}, { stubs: { VCIcon: true }, components: { RouterLink } });

    mounted.push(result.wrapper);

    return result;
}

/** Mounts the details over an event the spec swaps, with the resolver above. */
function mountReactive(entity: Ref<EventEntity>, handlers: FakeHandlerMap) {
    const host = defineComponent({
        setup() {
            provideRecordLinkResolver(RESOLVER);

            return () => h(AEventDetails, { entity: entity.value });
        },
    });

    const result = mountKitComponent(host, {}, handlers, {}, { stubs: { VCIcon: true }, components: { RouterLink } });

    mounted.push(result.wrapper);

    return result;
}

describe('AEventDetails', () => {
    it('should name and link a referenced record through the resolver', async () => {
        const { wrapper } = mountDetails();

        await vi.waitFor(() => expect(wrapper.find(`[data-event-references] a[href="/users/${USER_ID}"]`).text()).toEqual('admin'));

        const items = wrapper.findAll('[data-event-references] li');

        expect(items).toHaveLength(2);
        expect(wrapper.find(`[data-event-references] a[href="/users/${USER_ID}"]`).text()).toEqual('admin');
        // a record type the host has no page for: its id, unlinked
        expect(items[0]!.find('a').exists()).toBe(false);
        expect(items[0]!.text()).toContain(ATTRIBUTE_ID);
    });

    it('should name a referenced record the actor may not read by its id, unlinked', async () => {
        const { wrapper } = mountDetails({
            [`GET /users/${USER_ID}`]: () => {
                throw new Error('forbidden');
            },
        });

        await flushPromises();
        await flushPromises();

        expect(wrapper.findAll('[data-event-references] li')).toHaveLength(2);
        expect(wrapper.find('[data-event-references] a').exists()).toBe(false);
        expect(wrapper.find('[data-event-references]').text()).toContain(USER_ID);
    });

    it('should link nothing without a resolver', async () => {
        const { wrapper } = mountDetails(undefined, null);

        await flushPromises();
        await flushPromises();

        // a host without record pages still shows the names it could read
        expect(wrapper.find('[data-event-references]').text()).toContain('admin');
        expect(wrapper.find('a').exists()).toBe(false);
    });

    it('should name references added to the same event', async () => {
        const entity = ref<EventEntity>({ ...EVENT, references: [] });
        const { wrapper } = mountReactive(entity, { [`GET /users/${USER_ID}`]: () => ({ data: { id: USER_ID, name: 'admin' }, meta: {} }) });

        await flushPromises();

        expect(wrapper.find('[data-event-references]').text()).not.toContain('admin');

        // appended in place, as a host refreshing the relation would
        entity.value.references!.push(...EVENT.references!);

        await vi.waitFor(() => expect(wrapper.find(`[data-event-references] a[href="/users/${USER_ID}"]`).text()).toEqual('admin'));
    });

    it('should keep the newest lookup when an older one for the same event settles last', async () => {
        const { promise: firstRead, reject: refuseFirst } = Promise.withResolvers<never>();
        let reads = 0;

        const entity = ref<EventEntity>(EVENT);
        const { wrapper } = mountReactive(entity, {
            [`GET /users/${USER_ID}`]: () => {
                reads += 1;

                return reads === 1 ? firstRead : { data: { id: USER_ID, name: 'admin' }, meta: {} };
            },
        });

        await flushPromises();

        // away and back: the first lookup for this event is still in flight
        entity.value = {
            ...EVENT,
            id: 'other',
            references: [],
        };
        await flushPromises();
        entity.value = { ...EVENT };

        await vi.waitFor(() => expect(wrapper.find(`[data-event-references] a[href="/users/${USER_ID}"]`).text()).toEqual('admin'));

        refuseFirst(new Error('forbidden'));
        await flushPromises();
        await flushPromises();

        expect(wrapper.find(`[data-event-references] a[href="/users/${USER_ID}"]`).text()).toEqual('admin');
    });

    it('should link the actor and the session and describe the device', async () => {
        const { wrapper } = mountDetails();

        await flushPromises();

        expect(wrapper.find(`[data-event-actor] a[href="/users/${USER_ID}"]`).text()).toEqual('admin');
        expect(wrapper.find(`[data-event-actor] a[href="/sessions/${SESSION_ID}"]`).exists()).toBe(true);
        expect(wrapper.find('[data-event-device]').text()).toEqual('Chrome 130 · Linux');
        expect(wrapper.find('[data-event-changes] tbody').text()).toContain('light');
    });

    it('should render names it is given without loading them', async () => {
        const names : EventReferenceNames = { names: { [`user:${USER_ID}`]: 'given' }, unreadable: {} };
        const { wrapper, httpClient } = mountDetails(undefined, RESOLVER, names);

        await flushPromises();

        expect(wrapper.find(`[data-event-references] a[href="/users/${USER_ID}"]`).text()).toEqual('given');
        expect(httpClient.requests.some((request) => request.url.startsWith('users'))).toBe(false);
    });
});

describe('loadEventReferenceNames', () => {
    it('should name a readable record and mark a refused one unreadable', async () => {
        const client = createFakeClient({
            handlers: {
                [`GET /users/${USER_ID}`]: () => ({
                    data: {
                        id: USER_ID,
                        name: 'admin',
                        displayName: 'Admin',
                    },
                    meta: {},
                }),
            },
        });

        const readable = await loadEventReferenceNames(client, EVENT);

        expect(readable).toEqual({ names: { [`user:${USER_ID}`]: 'Admin' }, unreadable: {} });

        const refused = await loadEventReferenceNames(createFakeClient({
            handlers: {
                [`GET /users/${USER_ID}`]: () => {
                    throw new Error('forbidden');
                },
            },
        }), EVENT);

        expect(refused).toEqual({ names: {}, unreadable: { [`user:${USER_ID}`]: true } });
    });
});
