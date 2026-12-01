/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { PermissionEvaluationContext } from '@authup/access';
import { injectStore } from '@authup/client-web-kit';
import { PermissionName } from '@authup/core-kit';
import type { FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { mountPage } from '../utils/index.ts';

vi.mock('../../src/composables/toast.ts', () => ({ useToast: () => ({ show: vi.fn() }) }));

const REALM_ID = '9b2da478-4e64-43f7-899d-06f3b717e3a9';

function allow(names: string[] | 'all') {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx: PermissionEvaluationContext) => {
        const requested = Array.isArray(ctx.name) ? ctx.name : [ctx.name];
        const denied = names !== 'all' && requested.every((name) => !names.includes(name as string));

        if (denied) {
            throw new Error('denied');
        }
    });
}

function filterOf(request: FakeRequest) {
    return new URL(request.url, 'http://localhost').searchParams.get('filter') ?? '';
}

function totals(map: Record<string, number>) {
    return (request: FakeRequest) => {
        const filter = filterOf(request);
        const key = Object.keys(map).find((entry) => filter.includes(entry));

        return {
            data: [],
            meta: {
                total: key ? map[key] : 0,
                limit: 1,
                offset: 0,
            },
        };
    };
}

async function mountRealm(users: (request: FakeRequest) => unknown = totals({ active: 3, realmId: 24 })) {
    const mounted = await mountPage(`/realms/${REALM_ID}`, {
        [`GET /realms/${REALM_ID}`]: () => ({
            data: { id: REALM_ID, name: 'master' },
            meta: {
                endpoints: {
                    issuer: 'http://localhost/realms/master',
                    openidConfiguration: 'http://localhost/realms/master/.well-known/openid-configuration',
                    jwks: 'http://localhost/realms/master/jwks',
                },
            },
        }),
        'GET /users': users,
        'GET /clients': totals({ realmId: 5 }),
        'GET /sessions': totals({ realmId: 17 }),
        'GET /events': totals({ loginFailed: 4, login: 143 }),
        '*': totals({}),
    });

    return mounted;
}

function card(wrapper: Awaited<ReturnType<typeof mountRealm>>['wrapper'], key: string) {
    return wrapper.find(`[data-realm-count="${key}"]`);
}

describe('realm overview counts', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should count the realm\'s users with the inactive ones', async () => {
        allow('all');

        const { wrapper, httpClient } = await mountRealm();

        await vi.waitFor(() => expect(card(wrapper, 'users').find('[data-count-total]').text()).toEqual('24'), { timeout: 10_000 });
        expect(card(wrapper, 'users').text()).toContain('3 inactive');

        const userFilters = httpClient.requests
            .filter((request) => request.url.startsWith('users'))
            .map(filterOf);

        // the lists include global rows, so the count does too
        expect(userFilters.every((filter) => filter.includes(REALM_ID) && filter.includes('null'))).toBe(true);

        wrapper.unmount();
    });

    it('should count sessions and the sign-ins of the last seven days', async () => {
        allow('all');

        const { wrapper } = await mountRealm();

        await vi.waitFor(() => expect(card(wrapper, 'sessions').find('[data-count-total]').text()).toEqual('17'), { timeout: 10_000 });
        await vi.waitFor(() => expect(card(wrapper, 'sign-ins').find('[data-count-total]').text()).toEqual('143'), { timeout: 10_000 });
        expect(card(wrapper, 'sign-ins').text()).toContain('4 failed');
        expect(card(wrapper, 'clients').find('[data-count-total]').text()).toEqual('5');

        wrapper.unmount();
    });

    it('should hide a card the actor may not read', async () => {
        allow([PermissionName.REALM_UPDATE, PermissionName.USER_READ]);

        const { wrapper } = await mountRealm();

        await vi.waitFor(() => expect(card(wrapper, 'users').exists()).toBe(true), { timeout: 10_000 });
        expect(card(wrapper, 'clients').exists()).toBe(false);
        expect(card(wrapper, 'sign-ins').exists()).toBe(false);

        wrapper.unmount();
    });

    it('should link a count to its list only for the managed realm, with the counted filters', async () => {
        allow('all');

        const { wrapper } = await mountRealm();

        await vi.waitFor(() => expect(card(wrapper, 'users').find('[data-count-total]').text()).toEqual('24'), { timeout: 10_000 });
        expect(card(wrapper, 'users').find('a').exists()).toBe(false);

        injectStore(undefined, wrapper.vm.$.appContext.app).setRealmManagement({ id: REALM_ID, name: 'master' });
        await flushPromises();

        await vi.waitFor(() => expect(card(wrapper, 'users').find('a').exists()).toBe(true), { timeout: 10_000 });
        expect(card(wrapper, 'users').find('a').attributes('href')).toEqual('/users');

        const signIns = card(wrapper, 'sign-ins').find('a').attributes('href') ?? '';

        expect(signIns.startsWith('/events?')).toBe(true);
        expect(signIns).toContain('event=login');
        expect(signIns).toContain('from=');

        wrapper.unmount();
    });

    it('should keep a total when only its breakdown fails', async () => {
        allow('all');

        const { wrapper } = await mountRealm((request: FakeRequest) => {
            if (filterOf(request).includes('active')) {
                throw new Error('breakdown failed');
            }

            return {
                data: [],
                meta: {
                    total: 24,
                    limit: 1,
                    offset: 0,
                },
            };
        });

        await vi.waitFor(() => expect(card(wrapper, 'users').find('[data-count-total]').text()).toEqual('24'), { timeout: 10_000 });
        expect(card(wrapper, 'users').find('[data-count-subtitle]').exists()).toBe(false);

        wrapper.unmount();
    });

    it('should request each count once while the permission checks settle', async () => {
        allow('all');

        const { wrapper, httpClient } = await mountRealm();

        await vi.waitFor(() => expect(card(wrapper, 'users').find('[data-count-total]').text()).toEqual('24'), { timeout: 10_000 });
        await flushPromises();

        expect(httpClient.requests.filter((request) => request.url.startsWith('users')).length).toEqual(2);

        wrapper.unmount();
    });
});
