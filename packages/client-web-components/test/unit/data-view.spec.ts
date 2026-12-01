/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { install } from '@authup/client-web-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import vuecs from '@vuecs/core';
import installOverlays from '@vuecs/overlays';
import installTable from '@vuecs/table';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { AUserDataView } from '../../src/index.ts';

const noop = () => undefined;

function mountView() {
    const urls : string[] = [];
    const pinia = createPinia();
    const httpClient = createFakeClient({
        handlers: {
            'GET /users': (request: { url: string }) => {
                urls.push(decodeURIComponent(request.url));

                return {
                    data: [{
                        id: 'u1',
                        name: 'alice',
                        createdAt: '2026-01-01T00:00:00.000Z',
                        updatedAt: '2026-01-01T00:00:00.000Z',
                    }],
                    meta: {
                        total: 1,
                        limit: 10,
                        offset: 0,
                    },
                };
            },
        },
    });

    // An embedding host: no router and no provided store, so the view keeps
    // its state in memory.
    const wrapper = mount(AUserDataView, {
        global: {
            stubs: { VCIcon: true },
            plugins: [
                pinia,
                [vuecs, {}],
                installOverlays,
                installTable,
                [{ install }, {
                    baseURL: 'http://fake.test',
                    httpClient,
                    pinia,
                    isServer: true,
                    translatorLocale: 'en',
                    cookieGet: noop,
                    cookieSet: noop,
                    cookieUnset: noop,
                }],
            ],
        },
    });

    return { wrapper, urls };
}

describe('AUserDataView', () => {
    it('should list and filter without a router', async () => {
        const { wrapper, urls } = mountView();

        await flushPromises();

        expect(wrapper.text()).toContain('alice');
        expect(urls).toHaveLength(1);

        await wrapper.get('[role="radio"][value="false"]').trigger('click');
        await flushPromises();

        expect(urls).toHaveLength(2);
        expect(urls[1]).toContain('active');
    });
});
