/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { PermissionEvaluationContext } from '@authup/access';
import type { Client } from '@authup/core-kit';
import { PermissionName } from '@authup/core-kit';
import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import {
    AClientTokenExchangeCapabilitiesView,
    AEntityDelete,
    TOKEN_EXCHANGE_CAPABILITY_ACCESS_PERMISSIONS,
} from '../../../../src/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const CLIENT_ID = '3f5a1c2e-7d4b-4e8a-9c0f-1a2b3c4d5e6f';
const CAPABILITY_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

const capability = {
    id: CAPABILITY_ID,
    audience: 'storage',
    value: 'bucket',
    maxAge: 600,
    realmScope: 'any',
    clientId: CLIENT_ID,
    realmId: '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
};

const HANDLERS : FakeHandlerMap = {
    'GET /client-token-exchange-capabilities': () => ({
        data: [capability],
        meta: {
            total: 1,
            limit: 10,
            offset: 0,
        },
    }),
};

function allow(...names: string[]) {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx: PermissionEvaluationContext) => {
        const requested = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

        const denied = requested.every((name) => !names.includes(name));

        if (denied) {
            throw new Error('denied');
        }
    });
}

const mounted : { unmount: () => void }[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }

    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

function mountView(handlers: FakeHandlerMap = HANDLERS) {
    const result = mountKitComponent(
        AClientTokenExchangeCapabilitiesView,
        { entity: { id: CLIENT_ID, name: 'hub' } as Client },
        handlers,
        {},
        { stubs: { VCIcon: true } },
    );

    mounted.push(result.wrapper);

    return result;
}

function capabilityReads(requests: { method: string, url: string }[]) {
    return requests.filter((request) => request.method === 'GET' && request.url.startsWith('client-token-exchange-capabilities'));
}

describe('AClientTokenExchangeCapabilitiesView', () => {
    it('should read the capabilities with any permission of the read set', () => {
        expect(TOKEN_EXCHANGE_CAPABILITY_ACCESS_PERMISSIONS).toEqual([
            PermissionName.CLIENT_TOKEN_EXCHANGE_CAPABILITY_READ,
            PermissionName.CLIENT_TOKEN_EXCHANGE_CAPABILITY_UPDATE,
            PermissionName.CLIENT_TOKEN_EXCHANGE_CAPABILITY_DELETE,
        ]);
    });

    it('should neither render nor load the capabilities without a permission that reads them', async () => {
        allow(PermissionName.CLIENT_UPDATE);

        const { wrapper, httpClient } = mountView();

        await flushPromises();
        await flushPromises();

        expect(wrapper.find('table').exists()).toBe(false);
        expect(capabilityReads(httpClient.requests)).toHaveLength(0);
    });

    it('should list the capabilities with the read permission, without any write control', async () => {
        allow(PermissionName.CLIENT_TOKEN_EXCHANGE_CAPABILITY_READ);

        const { wrapper } = mountView();

        await vi.waitFor(() => expect(wrapper.find('table').text()).toContain('storage'));

        expect(wrapper.findComponent(AEntityDelete).exists()).toBe(false);
        expect(wrapper.find('button[aria-label="Details"]').exists()).toBe(false);
    });

    it('should emit failed when the list can not be loaded', async () => {
        allow(...Object.values(PermissionName));

        const { wrapper } = mountView({
            'GET /client-token-exchange-capabilities': () => {
                throw new Error('unreachable');
            },
        });

        await vi.waitFor(() => expect(wrapper.emitted('failed')).toHaveLength(1));
    });

    it('should emit failed when a delete is refused', async () => {
        allow(...Object.values(PermissionName));

        const { wrapper } = mountView();

        await vi.waitFor(() => expect(wrapper.findComponent(AEntityDelete).exists()).toBe(true));

        const error = new Error('forbidden');

        wrapper.findComponent(AEntityDelete).vm.$emit('failed', error);

        expect(wrapper.emitted('failed')).toEqual([[error]]);
    });
});
