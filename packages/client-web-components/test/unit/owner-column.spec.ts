/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import { PermissionName } from '@authup/core-kit';
import type { FakeClient } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import { VCFilterSelect } from '@vuecs/filters';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { Component } from 'vue';
import { APermissionsView, APoliciesView, ARolesView } from '../../src/index.ts';
import { mountKitComponent } from '../utils/index.ts';

const CLIENT_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const CLIENT_NAMED_ID = '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d';
const CLIENT_UNKNOWN_ID = '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b';

const VIEWS : [string, Component][] = [
    ['roles', ARolesView],
    ['permissions', APermissionsView],
    ['policies', APoliciesView],
];

const page = (data: unknown[]) => ({
    data,
    meta: {
        total: data.length,
        limit: 50,
        offset: 0,
    },
});

const DATES = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };

const mounted : { unmount: () => void }[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }

    vi.restoreAllMocks();
});

function grant(canReadClients: boolean) {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx) => {
        if (!canReadClients && [ctx.name].flat().includes(PermissionName.CLIENT_READ)) {
            throw new Error('denied');
        }
    });
}

async function mountView(prefix: string, component: Component) {
    const { wrapper, httpClient } = mountKitComponent(component, {}, {
        [`GET /${prefix}`]: () => page([
            {
                id: 'r1',
                name: 'labelled',
                clientId: CLIENT_ID,
            },
            {
                id: 'r2',
                name: 'named',
                clientId: CLIENT_NAMED_ID,
            },
            {
                id: 'r3',
                name: 'unknown',
                clientId: CLIENT_UNKNOWN_ID,
            },
            {
                id: 'r4',
                name: 'unowned',
                clientId: null,
            },
        ].map((row) => ({ ...row, ...DATES }))),
        'GET /clients': () => page([
            {
                id: CLIENT_ID,
                name: 'forum',
                displayName: 'The Forum',
            },
            {
                id: CLIENT_NAMED_ID,
                name: 'billing',
                displayName: null,
            },
        ]),
    }, { translatorLocale: 'en' }, { stubs: { VCIcon: true } });

    mounted.push(wrapper);

    await flushPromises();

    const headers = wrapper.findAll('thead th').map((cell) => cell.text());

    return {
        wrapper,
        httpClient,
        headers,
        cells: (header: string) => wrapper.findAll('tbody tr')
            .map((row) => row.findAll('td').at(headers.indexOf(header))!.text()),
    };
}

function readsOf(httpClient: FakeClient, prefix: string) {
    return httpClient.requests
        .map((request) => decodeURIComponent(request.url))
        .filter((url) => url.replace(/^\//, '').startsWith(prefix));
}

describe.each(VIEWS)('owner of the %s list', (prefix, component) => {
    it('should show the owning client before the dates', async () => {
        grant(true);

        const {
            headers,
            cells,
            httpClient,
        } = await mountView(prefix, component);

        expect(headers).toContain('Owner');
        expect(headers.indexOf('Owner')).toBe(headers.findIndex((header) => header.startsWith('Created')) - 1);
        expect(cells('Owner')).toEqual(['The Forum', 'billing', CLIENT_UNKNOWN_ID, '']);

        expect(readsOf(httpClient, 'clients')).toHaveLength(1);
    });

    it('should have no owner column without the permission to read clients', async () => {
        grant(false);

        const { headers, httpClient } = await mountView(prefix, component);

        expect(headers.some((header) => header.startsWith('Created'))).toBe(true);
        expect(headers).not.toContain('Owner');
        expect(readsOf(httpClient, 'clients')).toHaveLength(0);
    });

    it('should filter by the owning client or by none', async () => {
        grant(true);

        const { wrapper, httpClient } = await mountView(prefix, component);
        const select = wrapper.findAllComponents(VCFilterSelect)
            .find((item) => item.props('label') === 'Owner');

        expect(select).toBeDefined();
        expect(select!.props('options')).toEqual([
            { value: 'none', label: 'No client' },
            { value: CLIENT_ID, label: 'The Forum' },
            { value: CLIENT_NAMED_ID, label: 'billing' },
        ]);

        select!.vm.$emit('update:modelValue', CLIENT_ID);

        await vi.waitFor(() => expect(readsOf(httpClient, prefix).at(-1)).toContain(`eq(clientId,'${CLIENT_ID}')`));

        select!.vm.$emit('update:modelValue', 'none');

        await vi.waitFor(() => expect(readsOf(httpClient, prefix).at(-1)).toContain('eq(clientId,null)'));
    });
});
