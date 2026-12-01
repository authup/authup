/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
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
import { describeUserAgent } from '../../src/composables/user-agent.ts';
import { mountPage, warmRecordViews } from '../utils/index.ts';

vi.mock('../../src/composables/toast.ts', () => ({ useToast: () => ({ show: vi.fn() }) }));

const SESSION_ID = '01a23130-faa7-7e6f-9a17-778bc7664143';
const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const CLIENT_ID = '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d';

const FIREFOX = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15.7; rv:147.0) Gecko/20100101 Firefox/147.0';

const EMPTY = {
    data: [],
    meta: {
        total: 0,
        limit: 10,
        offset: 0,
    },
};

function session(overrides: Record<string, unknown> = {}) {
    return {
        id: SESSION_ID,
        sub: USER_ID,
        subKind: 'user',
        userId: USER_ID,
        clientId: CLIENT_ID,
        realmId: '9b2da478-4e64-43f7-899d-06f3b717e3a9',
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

let tokenExpiresAt : string | undefined;

async function mountSession(path = `/sessions/${SESSION_ID}`, overrides: Record<string, unknown> = {}) {
    const mounted = await mountPage(path, {
        [`GET /sessions/${SESSION_ID}`]: () => ({ data: session(overrides), meta: {} }),
        [`GET /users/${USER_ID}`]: () => ({ data: { id: USER_ID, name: 'alice' }, meta: {} }),
        [`GET /clients/${CLIENT_ID}`]: () => ({ data: { id: CLIENT_ID, name: 'admin-console' }, meta: {} }),
        'GET /session-tokens': () => ({
            data: [{
                id: 't1',
                kind: 'refresh',
                sessionId: SESSION_ID,
                createdAt: '2026-01-01T00:00:00.000Z',
                expiresAt: tokenExpiresAt,
            }],
            meta: {
                total: 1,
                limit: 5,
                offset: 0,
            },
        }),
        '*': () => EMPTY,
    });

    await flushPromises();

    return mounted;
}

describe('session page', () => {
    beforeAll(warmRecordViews, 30_000);

    beforeEach(() => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async () => undefined);
    });

    afterEach(() => {
        vi.useRealTimers();
        tokenExpiresAt = undefined;
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('should head the page with the subject, its status and the device', async () => {
        const { wrapper } = await mountSession();

        await vi.waitFor(() => expect(wrapper.find('h1').text()).toContain('alice'), { timeout: 10_000 });

        expect(wrapper.find('[data-session-status]').text()).toEqual('Active');
        expect(wrapper.find('.sub-title').text()).toEqual('Firefox 147 · macOS');
        expect(wrapper.find('[data-record-tabs]').text()).toContain('Security');
        expect(wrapper.find('[data-record-tabs]').text()).toContain('Activity');

        wrapper.unmount();
    });

    it('should mark a session past its expiry as expired', async () => {
        const { wrapper } = await mountSession(undefined, { expiresAt: '2026-01-02T00:00:00.000Z' });

        await vi.waitFor(() => expect(wrapper.find('[data-session-status]').exists()).toBe(true), { timeout: 10_000 });

        expect(wrapper.find('[data-session-status]').text()).toEqual('Expired');

        wrapper.unmount();
    });

    it('should link the subject and the application and name the sign-in method', async () => {
        const { wrapper } = await mountSession();

        await vi.waitFor(() => expect(wrapper.find('[data-session-subject]').exists()).toBe(true), { timeout: 10_000 });

        const subject = wrapper.find('[data-session-subject]');

        expect(subject.find(`a[href="/users/${USER_ID}"]`).text()).toEqual('alice');
        expect(subject.find(`a[href="/clients/${CLIENT_ID}"]`).text()).toEqual('admin-console');
        expect(wrapper.find('[data-session-sign-in]').text()).toContain('Password');
        expect(wrapper.find('[data-session-device]').attributes('title')).toEqual(FIREFOX);

        wrapper.unmount();
    });

    it('should name, not link, an application the viewer may not open', async () => {
        vi.restoreAllMocks();
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx) => {
            const names = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

            if (names.includes(PermissionName.CLIENT_UPDATE)) {
                throw new Error('denied');
            }
        });

        const { wrapper } = await mountSession();

        await vi.waitFor(() => expect(wrapper.find(`[data-session-subject] a[href="/users/${USER_ID}"]`).exists()).toBe(true), { timeout: 10_000 });

        const subject = wrapper.find('[data-session-subject]');

        expect(subject.find(`a[href="/clients/${CLIENT_ID}"]`).exists()).toBe(false);
        expect(subject.text()).toContain('admin-console');

        wrapper.unmount();
    });

    it('should show the raw user agent of a client it does not recognize', async () => {
        const { wrapper } = await mountSession(undefined, { userAgent: 'curl/8.7.1' });

        await vi.waitFor(() => expect(wrapper.find('[data-session-device]').exists()).toBe(true), { timeout: 10_000 });

        expect(wrapper.find('[data-session-device]').text()).toEqual('curl/8.7.1');

        wrapper.unmount();
    });

    it('should summarize the session tokens on the overview', async () => {
        const { wrapper } = await mountSession();

        await vi.waitFor(() => expect(wrapper.find('[data-record-summary="tokens"]').exists()).toBe(true), { timeout: 10_000 });

        const card = wrapper.find('[data-record-summary="tokens"]');

        expect(card.find('[data-count-total]').text()).toEqual('1');
        expect(card.find('a[data-summary-all]').attributes('href')).toEqual(`/sessions/${SESSION_ID}/security/tokens`);

        wrapper.unmount();
    });

    it('should list the session tokens with their status under Security', async () => {
        const { wrapper } = await mountSession(`/sessions/${SESSION_ID}/security`);

        await vi.waitFor(() => expect(wrapper.find('[data-token-status]').exists()).toBe(true), { timeout: 10_000 });

        expect(wrapper.find('[data-token-status]').text()).toEqual('Active');

        wrapper.unmount();
    });

    it('should list what ran in the session and what was done to it under Activity', async () => {
        const mounted = await mountSession(`/sessions/${SESSION_ID}/activity`);

        await vi.waitFor(() => expect(mounted.httpClient.requests.some((request) => request.url.startsWith('events'))).toBe(true), { timeout: 10_000 });
        await flushPromises();

        const read = decodeURIComponent(mounted.httpClient.requests
            .filter((request) => request.url.startsWith('events'))
            .pop()!.url);

        expect(read).toContain(`or(and(eq(references.refType,'session'),eq(references.refId,'${SESSION_ID}')),eq(sessionId,'${SESSION_ID}'))`);

        mounted.wrapper.unmount();
    });

    it('should flip the session badge to Expired once expiresAt passes', async () => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });

        const { wrapper } = await mountSession(undefined, { expiresAt: new Date(Date.now() + 10_000).toISOString() });

        await vi.waitFor(() => expect(wrapper.find('[data-session-status]').exists()).toBe(true), { timeout: 10_000 });
        expect(wrapper.find('[data-session-status]').text()).toEqual('Active');

        const later = Date.now() + 30_000;

        vi.spyOn(Date, 'now').mockReturnValue(later);
        vi.advanceTimersByTime(30_000);
        await flushPromises();

        expect(wrapper.find('[data-session-status]').text()).toEqual('Expired');

        wrapper.unmount();
    });

    it('should flip a token badge to Expired once its expiresAt passes', async () => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
        tokenExpiresAt = new Date(Date.now() + 10_000).toISOString();

        const { wrapper } = await mountSession(`/sessions/${SESSION_ID}/security`);

        await vi.waitFor(() => expect(wrapper.find('[data-token-status]').exists()).toBe(true), { timeout: 10_000 });
        expect(wrapper.find('[data-token-status]').text()).toEqual('Active');

        const later = Date.now() + 30_000;

        vi.spyOn(Date, 'now').mockReturnValue(later);
        vi.advanceTimersByTime(30_000);
        await flushPromises();

        expect(wrapper.find('[data-token-status]').text()).toEqual('Expired');

        wrapper.unmount();
    });
});

describe('describeUserAgent', () => {
    it.each([
        [FIREFOX, 'Firefox 147 · macOS'],
        ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0', 'Edge 131 · Windows'],
        ['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36', 'Chrome 130 · Linux'],
        ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', 'Safari 18 · iOS'],
        ['curl/8.7.1', undefined],
        ['', undefined],
    ])('should describe %s', (input, expected) => {
        expect(describeUserAgent(input)).toEqual(expected);
    });
});
