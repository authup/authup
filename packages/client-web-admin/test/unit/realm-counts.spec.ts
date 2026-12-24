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
import type { AuthorizationCheckPayload } from '@authup/core-http-kit';
import type { FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { defineComponent, h, ref } from 'vue';
import RealmCounts from '../../src/record/RealmCounts.vue';
import { adminSections, omitAdminSections } from '../../src/sections/index.ts';
import type { MountWithAdminContextOptions } from '../utils/index.ts';
import { mountWithAdminContext } from '../utils/index.ts';

const REALM_ID = '9b2da478-4e64-43f7-899d-06f3b717e3a9';

const OTHER_REALM_ID = '3f0c2b8e-55a1-4a43-9f7e-2a4c1d1b7e10';

let allowed : string[] | 'all' = 'all';

/** The batch check answers what `allow` grants, in every requested target realm. */
function checkAnswer(request: FakeRequest) {
    const payload = request.body as AuthorizationCheckPayload;
    const targetRealms = Array.isArray(payload.targetRealms) ? payload.targetRealms : [];

    return (payload.names ?? [])
        .filter((name) => allowed === 'all' || allowed.includes(name))
        .map((name) => ({ name, targetRealms }));
}

function allow(names: string[] | 'all') {
    allowed = names;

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

async function mountRealm(
    users: (request: FakeRequest) => unknown = totals({ active: 3, realmId: 24 }),
    check: (request: FakeRequest) => unknown = checkAnswer,
    options: MountWithAdminContextOptions = {},
) {
    return mountWithAdminContext({ render: () => h(RealmCounts, { realmId: REALM_ID }) }, {
        ...options,
        handlers: {
            'POST /authorization/check': check,
            'GET /users': users,
            'GET /clients': totals({ realmId: 5 }),
            'GET /sessions': totals({ realmId: 17 }),
            '*': totals({}),
        },
    });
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

    it('should count sessions and clients', async () => {
        allow('all');

        const { wrapper } = await mountRealm();

        await vi.waitFor(() => expect(card(wrapper, 'sessions').find('[data-count-total]').text()).toEqual('17'), { timeout: 10_000 });
        await vi.waitFor(() => expect(card(wrapper, 'clients').find('[data-count-total]').text()).toEqual('5'), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('should hide a card the actor may not read', async () => {
        allow([PermissionName.REALM_UPDATE, PermissionName.USER_READ]);

        const { wrapper } = await mountRealm();

        await vi.waitFor(() => expect(card(wrapper, 'users').exists()).toBe(true), { timeout: 10_000 });
        expect(card(wrapper, 'clients').exists()).toBe(false);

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

    it('should hide a card the actor cannot read in that realm', async () => {
        allow('all');

        const { wrapper, httpClient } = await mountRealm(undefined, (request) => checkAnswer(request)
            .filter((entry) => entry.name !== PermissionName.USER_READ));

        await vi.waitFor(() => expect(card(wrapper, 'clients').find('[data-count-total]').text()).toEqual('5'), { timeout: 10_000 });
        expect(card(wrapper, 'users').exists()).toBe(false);
        expect(httpClient.requests.some((request) => request.url.startsWith('users'))).toBe(false);

        const checks = httpClient.requests.filter((request) => request.url.startsWith('authorization/check'));

        expect(checks.length).toEqual(1);
        expect((checks[0]!.body as AuthorizationCheckPayload).targetRealms).toEqual([REALM_ID]);

        wrapper.unmount();
    });

    it('should hide every card when the check fails', async () => {
        allow('all');

        const { wrapper, httpClient } = await mountRealm(undefined, () => {
            throw new Error('check failed');
        });

        await flushPromises();

        expect(wrapper.find('[data-realm-count]').exists()).toBe(false);
        expect(httpClient.requests.some((request) => request.url.startsWith('users'))).toBe(false);

        wrapper.unmount();
    });

    it('should keep the newer count when a realm is visited again', async () => {
        allow('all');

        const realmId = ref(REALM_ID);
        const Host = defineComponent({ render: () => h(RealmCounts, { realmId: realmId.value }) });

        let releaseFirst : (() => void) | undefined;
        let firstVisit = true;

        const { wrapper } = await mountWithAdminContext(Host, {
            handlers: {
                'POST /authorization/check': checkAnswer,
                'GET /clients': (request) => {
                    const answer = totals({ [OTHER_REALM_ID]: 8, realmId: 5 })(request);

                    if (firstVisit && filterOf(request).includes(REALM_ID)) {
                        firstVisit = false;

                        // the first visit's count arrives last, with an outdated total
                        return new Promise((resolve) => {
                            releaseFirst = () => resolve({ ...answer, meta: { ...answer.meta, total: 99 } });
                        });
                    }

                    return answer;
                },
                '*': totals({}),
            },
        });

        await vi.waitFor(() => expect(releaseFirst).toBeDefined(), { timeout: 10_000 });

        realmId.value = OTHER_REALM_ID;
        await flushPromises();
        realmId.value = REALM_ID;
        await flushPromises();

        await vi.waitFor(() => expect(card(wrapper, 'clients').find('[data-count-total]').text()).toEqual('5'), { timeout: 10_000 });

        releaseFirst!();
        await flushPromises();

        expect(card(wrapper, 'clients').find('[data-count-total]').text()).toEqual('5');

        wrapper.unmount();
    });

    it('should re-check and recount when the realm changes', async () => {
        allow('all');

        const realmId = ref(REALM_ID);
        const Host = defineComponent({ render: () => h(RealmCounts, { realmId: realmId.value }) });

        const { wrapper, httpClient } = await mountWithAdminContext(Host, {
            handlers: {
                'POST /authorization/check': (request) => {
                    const payload = request.body as AuthorizationCheckPayload;

                    // the actor reads the users of the first realm only
                    if (Array.isArray(payload.targetRealms) && payload.targetRealms.includes(OTHER_REALM_ID)) {
                        return checkAnswer(request).filter((entry) => entry.name !== PermissionName.USER_READ);
                    }

                    return checkAnswer(request);
                },
                'GET /users': totals({ active: 3, realmId: 24 }),
                'GET /clients': (request) => totals({ [OTHER_REALM_ID]: 8, realmId: 5 })(request),
                '*': totals({}),
            },
        });

        await vi.waitFor(() => expect(card(wrapper, 'users').find('[data-count-total]').text()).toEqual('24'), { timeout: 10_000 });
        expect(card(wrapper, 'clients').find('[data-count-total]').text()).toEqual('5');

        realmId.value = OTHER_REALM_ID;
        await flushPromises();

        await vi.waitFor(() => expect(card(wrapper, 'clients').find('[data-count-total]').text()).toEqual('8'), { timeout: 10_000 });
        expect(card(wrapper, 'users').exists()).toBe(false);

        const checks = httpClient.requests
            .filter((request) => request.url.startsWith('authorization/check'))
            .map((request) => (request.body as AuthorizationCheckPayload).targetRealms);

        expect(checks).toEqual([[REALM_ID], [OTHER_REALM_ID]]);

        wrapper.unmount();
    });

    it('should link a count under the base, and leave out the link of an unmounted section', async () => {
        allow('all');

        const { wrapper } = await mountRealm(undefined, undefined, {
            base: '/admin',
            sections: omitAdminSections(adminSections, ['clients']),
        });

        injectStore(undefined, wrapper.vm.$.appContext.app).setRealmManagement({ id: REALM_ID, name: 'master' });

        await vi.waitFor(() => expect(card(wrapper, 'users').find('a').exists()).toBe(true), { timeout: 10_000 });
        expect(card(wrapper, 'users').find('a').attributes('href')).toEqual('/admin/users');
        expect(card(wrapper, 'clients').exists()).toBe(true);
        expect(card(wrapper, 'clients').find('a').exists()).toBe(false);

        wrapper.unmount();
    });
});
