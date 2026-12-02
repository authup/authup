/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { FakeRequest } from '@authup/core-http-kit/testing';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { AIdentityProviderAccountsView, AIdentityProviderRolesView } from '../../../../src/index.ts';
import { Suspense, defineComponent, h } from 'vue';
import { mountKitComponent } from '../../../utils/index.ts';

const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const PROVIDER_ID = '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d';
const ROLE_ID = '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b';

const PAGE = (data: unknown[]) => ({
    data,
    meta: {
        total: data.length,
        limit: 10,
        offset: 0,
    },
});

const mounted : { unmount: () => void }[] = [];

beforeEach(() => {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockResolvedValue(undefined);
});

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }

    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

function readsOf(requests: FakeRequest[], path: string) {
    return requests
        .filter((request) => request.method === 'GET' && request.url.startsWith(path))
        .map((request) => decodeURIComponent(request.url));
}

describe('AIdentityProviderAccountsView', () => {
    it('should list the user\'s linked accounts with their provider', async () => {
        const { wrapper, httpClient } = mountKitComponent(AIdentityProviderAccountsView, { entity: { id: USER_ID } }, {
            'GET /identity-provider-accounts': () => PAGE([{
                id: 'a1',
                userId: USER_ID,
                providerId: PROVIDER_ID,
                provider: {
                    id: PROVIDER_ID,
                    name: 'github',
                    displayName: 'GitHub',
                },
                providerUserName: 'octocat',
                createdAt: '2026-01-01T00:00:00.000Z',
            }]),
        }, {}, { stubs: { VCIcon: true } });

        mounted.push(wrapper);

        await vi.waitFor(() => expect(wrapper.find('table').text()).toContain('octocat'));

        expect(wrapper.find('table').text()).toContain('GitHub');

        const [read] = readsOf(httpClient.requests, 'identity-provider-accounts');

        expect(read).toContain(`filter=eq(userId,'${USER_ID}')`);
        expect(read).toContain('include=provider');
    });

    it('should emit failed when the accounts cannot be read', async () => {
        const { wrapper } = mountKitComponent(AIdentityProviderAccountsView, { entity: { id: USER_ID } }, {
            'GET /identity-provider-accounts': () => {
                throw new Error('forbidden');
            },
        }, {}, { stubs: { VCIcon: true } });

        mounted.push(wrapper);

        await vi.waitFor(() => expect(wrapper.emitted('failed')).toHaveLength(1));
    });
});

describe('AIdentityProviderRolesView', () => {
    it('should list the roles, each with its mapping for the provider', async () => {
        // each row resolves its mapping in an async setup, so the host renders it under Suspense
        const view = () => h(AIdentityProviderRolesView, { entity: { id: PROVIDER_ID } });
        const host = defineComponent({ setup: () => () => h(Suspense, null, { default: view }) });
        const { wrapper, httpClient } = mountKitComponent(host, {}, {
            'GET /roles': () => PAGE([{ id: ROLE_ID, name: 'editor' }]),
            '*': () => PAGE([]),
        }, {}, { stubs: { VCIcon: true } });

        mounted.push(wrapper);

        await vi.waitFor(() => expect(wrapper.text()).toContain('editor'));
        await vi.waitFor(() => expect(readsOf(httpClient.requests, 'identity-provider-role-mappings').length).toBeGreaterThan(0));

        expect(readsOf(httpClient.requests, 'identity-provider-role-mappings')[0]).toContain(PROVIDER_ID);
    });

    it('should emit failed when the roles cannot be read', async () => {
        const { wrapper } = mountKitComponent(AIdentityProviderRolesView, { entity: { id: PROVIDER_ID } }, {
            'GET /roles': () => {
                throw new Error('forbidden');
            },
            '*': () => PAGE([]),
        }, {}, { stubs: { VCIcon: true } });

        mounted.push(wrapper);

        await vi.waitFor(() => expect(wrapper.emitted('failed')).toHaveLength(1));
    });
});
