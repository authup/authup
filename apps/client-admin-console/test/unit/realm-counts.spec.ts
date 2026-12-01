/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { PermissionEvaluationContext } from '@authup/access';
import { PermissionName } from '@authup/core-kit';
import type { FakeRequest } from '@authup/core-http-kit/testing';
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

async function mountRealm() {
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
        'GET /users': totals({ active: 3, realmId: 24 }),
        'GET /clients': totals({ realmId: 5 }),
        'GET /sessions': totals({ expiresAt: 17 }),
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

        expect(userFilters.every((filter) => filter.includes(`eq(realmId,'${REALM_ID}')`))).toBe(true);

        wrapper.unmount();
    });

    it('should count active sessions and the sign-ins of the last seven days', async () => {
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
});
