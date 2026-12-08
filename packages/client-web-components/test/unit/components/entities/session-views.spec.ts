/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { FakeHandlerMap, FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { Component } from 'vue';
import { defineComponent, h, ref } from 'vue';
import {
    AIdentitySessionsView,
    ASessionDetails,
    ASessionTokensView,
    ASessions,
    provideRecordLinkResolver,
} from '../../../../src/index.ts';
import type { RecordLinkResolver } from '../../../../src/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const SESSION_ID = '3c2b1a09-8f7e-4d6c-8b5a-493827161504';
const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const CLIENT_ID = '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d';
const FIREFOX = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15.7; rv:147.0) Gecko/20100101 Firefox/147.0';

const LINKS : RecordLinkResolver = (type, id) => `/${type}s/${id}`;

const confirmDialog = vi.hoisted(() => vi.fn(async (_options: Record<string, unknown>) => true));

vi.mock('@vuecs/overlays', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useAlertDialog: () => confirmDialog,
}));

function session(overrides: Record<string, unknown> = {}) {
    return {
        id: SESSION_ID,
        sub: USER_ID,
        subKind: 'user',
        userId: USER_ID,
        user: { id: USER_ID, name: 'alice' },
        clientId: CLIENT_ID,
        client: { id: CLIENT_ID, name: 'portal' },
        authMethod: 'pwd',
        mfaAt: null,
        ipAddress: '127.0.0.1',
        userAgent: FIREFOX,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        refreshedAt: null,
        seenAt: null,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        ...overrides,
    };
}

const PAGE = (data: unknown[]) => ({
    data,
    meta: {
        total: data.length,
        limit: 10,
        offset: 0,
    },
});

/** Mounts the component under a host that provides `links`, or none. */
function mountWithLinks(component: Component, props: Record<string, unknown>, handlers: FakeHandlerMap, links?: RecordLinkResolver) {
    const host = defineComponent({
        inheritAttrs: false,
        setup(_props, { attrs }) {
            if (links) {
                provideRecordLinkResolver(links);
            }

            return () => h(component, attrs);
        },
    });

    const result = mountKitComponent(host, props, { '*': () => PAGE([]), ...handlers }, {}, { stubs: { VCIcon: true } });

    mounted.push(result.wrapper);

    return result;
}

const mounted : { unmount: () => void }[] = [];

beforeEach(() => {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockResolvedValue(undefined);
    confirmDialog.mockClear();
});

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }

    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

describe('ASessionDetails', () => {
    it('should link the subject and the application through the resolver', async () => {
        const { wrapper } = mountWithLinks(ASessionDetails, { entity: session() }, {}, LINKS);

        await flushPromises();

        const links = wrapper.find('[data-session-subject]').findAll('a').map((a) => a.attributes('href'));

        expect(links).toEqual([`/users/${USER_ID}`, `/clients/${CLIENT_ID}`]);
        expect(wrapper.find('[data-session-device]').text()).toEqual('Firefox 147 · macOS');
    });

    it('should name, not link, the subject without a resolver', async () => {
        const { wrapper } = mountWithLinks(ASessionDetails, { entity: session() }, {});

        await flushPromises();

        expect(wrapper.find('[data-session-subject]').findAll('a')).toHaveLength(0);
        expect(wrapper.find('[data-session-subject]').text()).toContain('alice');
    });
});

describe('ASessionTokensView', () => {
    it('should link the application of a token through the resolver', async () => {
        const { wrapper } = mountWithLinks(ASessionTokensView, { sessionId: SESSION_ID }, {
            'GET /session-tokens': () => PAGE([{
                id: 't1',
                kind: 'refresh',
                sessionId: SESSION_ID,
                clientId: CLIENT_ID,
                client: { id: CLIENT_ID, name: 'portal' },
                createdAt: '2026-01-01T00:00:00.000Z',
                expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
            }]),
        }, LINKS);

        await vi.waitFor(() => expect(wrapper.find('[data-token-status]').exists()).toBe(true));

        expect(wrapper.find('[data-token-status]').text()).toEqual('Active');
        expect(wrapper.find(`a[href="/clients/${CLIENT_ID}"]`).text()).toContain('portal');
    });
});

describe('AIdentitySessionsView', () => {
    function sessionsHandlers(overrides: FakeHandlerMap = {}) : FakeHandlerMap {
        return {
            'GET /sessions': () => PAGE([session()]),
            'DELETE /sessions': () => ({ count: 2 }),
            ...overrides,
        };
    }

    it('should list the record\'s sessions and link each to its page', async () => {
        const { wrapper, httpClient } = mountWithLinks(AIdentitySessionsView, { entityId: USER_ID, entityType: 'user' }, sessionsHandlers(), LINKS);

        await vi.waitFor(() => expect(wrapper.find('table').text()).toContain('127.0.0.1'));

        const read = httpClient.requests.find((request: FakeRequest) => request.method === 'GET' && request.url.startsWith('sessions'))!;

        expect(decodeURIComponent(read.url)).toContain(`filter=eq(userId,'${USER_ID}')`);
        expect(wrapper.find(`a[href="/sessions/${SESSION_ID}"]`).exists()).toBe(true);
    });

    it('should list a client\'s sessions by the client and offer no revoke-all', async () => {
        const { wrapper, httpClient } = mountWithLinks(AIdentitySessionsView, { entityId: USER_ID, entityType: 'client' }, sessionsHandlers(), LINKS);

        await vi.waitFor(() => expect(wrapper.find('table').text()).toContain('127.0.0.1'));

        const read = httpClient.requests.find((request: FakeRequest) => request.method === 'GET' && request.url.startsWith('sessions'))!;

        expect(decodeURIComponent(read.url)).toContain(`filter=eq(clientId,'${USER_ID}')`);
        expect(wrapper.find('[data-sessions-revoke-all]').exists()).toBe(false);
    });

    it('should offer no details link without a resolver', async () => {
        const { wrapper } = mountWithLinks(AIdentitySessionsView, { entityId: USER_ID, entityType: 'user' }, sessionsHandlers());

        await vi.waitFor(() => expect(wrapper.find('table').text()).toContain('127.0.0.1'));

        expect(wrapper.find('a').exists()).toBe(false);
    });

    it('should emit revoked with the count after logging out everywhere', async () => {
        const { wrapper, httpClient } = mountWithLinks(AIdentitySessionsView, { entityId: USER_ID, entityType: 'user' }, sessionsHandlers());

        await vi.waitFor(() => expect(wrapper.find('[data-sessions-revoke-all]').exists()).toBe(true));
        await wrapper.find('[data-sessions-revoke-all]').trigger('click');

        const view = wrapper.findComponent(AIdentitySessionsView);

        await vi.waitFor(() => expect(view.emitted('revoked')).toEqual([[2]]));
        expect(view.emitted('failed')).toBeUndefined();

        // only the record's own sessions are revoked
        const revoke = httpClient.requests.find((request: FakeRequest) => request.method === 'DELETE')!;

        expect(decodeURIComponent(revoke.url)).toContain(`filter=eq(userId,'${USER_ID}')`);
    });

    it('should revoke nothing when the identity changed while the confirmation was open', async () => {
        const { promise: answer, resolve: confirm } = Promise.withResolvers<boolean>();

        confirmDialog.mockImplementationOnce(() => answer);

        const entityId = ref(USER_ID);
        const host = defineComponent({ setup: () => () => h(AIdentitySessionsView, { entityId: entityId.value, entityType: 'user' }) });
        const { wrapper, httpClient } = mountKitComponent(host, {}, { '*': () => PAGE([]), ...sessionsHandlers() }, {}, { stubs: { VCIcon: true } });

        mounted.push(wrapper);

        await vi.waitFor(() => expect(wrapper.find('[data-sessions-revoke-all]').exists()).toBe(true));
        await wrapper.find('[data-sessions-revoke-all]').trigger('click');

        // the view now shows another identity
        entityId.value = SESSION_ID;
        await flushPromises();
        confirm(true);
        await flushPromises();

        expect(httpClient.requests.some((request: FakeRequest) => request.method === 'DELETE')).toBe(false);
        expect(wrapper.findComponent(AIdentitySessionsView).emitted('revoked')).toBeUndefined();
    });

    it('should load the new last page once deleting the only row of the last page emptied it', async () => {
        const LAST_ID = '7d6c5b4a-3928-4a1b-8c0d-1e2f3a4b5c6d';
        let total = 11;

        const { wrapper, httpClient } = mountWithLinks(AIdentitySessionsView, { entityId: USER_ID, entityType: 'user' }, sessionsHandlers({
            'GET /sessions': (request: FakeRequest) => {
                const last = decodeURIComponent(request.url).includes('page[offset]=10');

                return {
                    data: [last ? session({ id: LAST_ID }) : session()],
                    meta: {
                        total,
                        limit: 10,
                        offset: last ? 10 : 0,
                    },
                };
            },
        }));

        const reads = () => httpClient.requests
            .filter((request: FakeRequest) => request.method === 'GET' && request.url.startsWith('sessions'))
            .map((request: FakeRequest) => decodeURIComponent(request.url));

        await vi.waitFor(() => expect(wrapper.findAll('nav button').some((button) => button.text() === '2')).toBe(true));

        await wrapper.findAll('nav button').find((button) => button.text() === '2')!.trigger('click');
        await flushPromises();

        expect(reads().at(-1)).toContain('page[offset]=10');

        const before = reads().length;

        total = 10;
        (wrapper.findComponent(ASessions).vm as unknown as { handleDeleted: (entity: unknown) => void })
            .handleDeleted(session({ id: LAST_ID }));
        await flushPromises();

        expect(reads()).toHaveLength(before + 1);
        expect(reads().at(-1)).not.toContain('page[offset]=10');
    });

    it('should emit failed when logging out everywhere is refused', async () => {
        const { wrapper } = mountWithLinks(AIdentitySessionsView, { entityId: USER_ID, entityType: 'user' }, sessionsHandlers({
            'DELETE /sessions': () => {
                throw new Error('forbidden');
            },
        }));

        await vi.waitFor(() => expect(wrapper.find('[data-sessions-revoke-all]').exists()).toBe(true));
        await wrapper.find('[data-sessions-revoke-all]').trigger('click');

        const view = wrapper.findComponent(AIdentitySessionsView);

        await vi.waitFor(() => expect(view.emitted('failed')).toHaveLength(1));
        expect(view.emitted('revoked')).toBeUndefined();
    });
});
