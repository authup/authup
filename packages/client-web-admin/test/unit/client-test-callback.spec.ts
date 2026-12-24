/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
} from 'vitest';
import type { RouteRecordRaw } from 'vue-router';
import { adminSections, buildAdminRoutes, defineAdminSection } from '../../src/index.ts';
import type { ClientTestAttempt } from '../../src/record/client-test/index.ts';
import { readAttempt } from '../../src/record/client-test/index.ts';
import { mountAdminPage } from '../utils/index.ts';

const CLIENT_ID = '3f5a1c2e-7d4b-4e8a-9c0f-1a2b3c4d5e6f';
const CALLBACK_PATH = '/clients/test/callback';

/** The real callback route, plus a stub for the client page it hands over to. */
function buildTestRoutes(base = '') : RouteRecordRaw[] {
    return [
        ...buildAdminRoutes({ sections: adminSections, base })
            .filter((route) => route.path === `${base}${CALLBACK_PATH}`),
        { path: `${base}/clients/:id/security/authorization`, component: { render: () => null } },
    ];
}

const attemptKey = (state: string) => `authup:client-test:attempt:${state}`;
const resultKey = (state: string) => `authup:client-test:result:${state}`;

/** Store a started run the way the sign-in test does. */
function storeAttempt(state: string) {
    const value : ClientTestAttempt = {
        clientId: CLIENT_ID,
        state,
        nonce: 'n1',
        verifier: 'v1',
        redirectUri: `http://localhost${CALLBACK_PATH}`,
        scopes: ['openid'],
        createdAt: Date.now(),
    };

    localStorage.setItem(attemptKey(state), JSON.stringify({ expiresAt: Date.now() + 60_000, value }));

    expect(readAttempt(state)).toEqual(value);
}

describe('src/pages/clients/test-callback.vue', () => {
    afterEach(() => {
        localStorage.clear();
    });

    it('refuses a callback for an unknown state', async () => {
        const { wrapper, router } = await mountAdminPage(`${CALLBACK_PATH}?state=unknown&code=c1`, { routes: buildTestRoutes() });

        expect(wrapper.find('[data-client-test-callback-refused]').exists()).toBe(true);
        expect(router.currentRoute.value.path).toEqual(CALLBACK_PATH);
        expect(localStorage.getItem(resultKey('unknown'))).toBeNull();
    });

    it('hands a known callback to the client security tab', async () => {
        storeAttempt('s1');

        const { router } = await mountAdminPage(`${CALLBACK_PATH}?state=s1&code=c1`, { routes: buildTestRoutes() });

        await flushPromises();

        expect(router.currentRoute.value.path).toEqual(`/clients/${CLIENT_ID}/security/authorization`);
        expect(router.currentRoute.value.query.test).toEqual('s1');
        expect(JSON.parse(localStorage.getItem(resultKey('s1'))!).value).toEqual({ code: 'c1' });
    });

    it('returns to the client record without an authorization view', async () => {
        storeAttempt('s1');

        const sections = adminSections.map((section) => (section.name === 'clients' ?
            defineAdminSection({
                ...section,
                views: section.views!.filter((view) => view.key !== 'authorization'),
            }) :
            section));

        const { router } = await mountAdminPage(`${CALLBACK_PATH}?state=s1&code=c1`, {
            sections,
            routes: [
                ...buildTestRoutes(),
                { path: '/clients/:id', component: { render: () => null } },
            ],
        });

        await flushPromises();

        expect(router.currentRoute.value.fullPath).toEqual(`/clients/${CLIENT_ID}`);
    });

    it('hands a callback over under the base', async () => {
        storeAttempt('s1');

        const { router } = await mountAdminPage(`/admin${CALLBACK_PATH}?state=s1&code=c1`, {
            base: '/admin',
            routes: buildTestRoutes('/admin'),
        });

        await flushPromises();

        expect(router.currentRoute.value.path).toEqual(`/admin/clients/${CLIENT_ID}/security/authorization`);
        expect(router.currentRoute.value.query.test).toEqual('s1');
    });
});
