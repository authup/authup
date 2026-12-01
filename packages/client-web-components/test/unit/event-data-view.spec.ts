/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { injectStore, install } from '@authup/client-web-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import vuecs from '@vuecs/core';
import installOverlays from '@vuecs/overlays';
import installTable from '@vuecs/table';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { AEventDataView } from '../../src/index.ts';

const noop = () => undefined;

const REALM_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';

function mountView(props: Record<string, unknown> = {}) {
    const urls : string[] = [];
    const pinia = createPinia();
    const collection = (request: { url: string }) => {
        urls.push(decodeURIComponent(request.url));

        return {
            data: [],
            meta: {
                total: 0,
                limit: 10,
                offset: 0,
            },
        };
    };
    const httpClient = createFakeClient({ handlers: { 'GET /events': collection, '*': collection } });

    const wrapper = mount(AEventDataView, {
        props,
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
                {
                    install: (app: Parameters<typeof injectStore>[1]) => {
                        injectStore(pinia, app).setRealmManagement({ id: REALM_ID, name: 'other' });
                    },
                },
            ],
        },
    });

    return {
        wrapper,
        eventURLs: () => urls.filter((url) => url.startsWith('events')),
    };
}

describe('AEventDataView', () => {
    it('should filter events by the managed realm and global', async () => {
        const { eventURLs } = mountView();

        await flushPromises();

        const url = eventURLs().at(-1)!;

        expect(url).toContain(`in(realmId,'${REALM_ID}',null)`);
    });

    it('should not scope by realm when realmScoped is false', async () => {
        const { eventURLs } = mountView({ realmScoped: false });

        await flushPromises();

        expect(eventURLs().at(-1)!).not.toContain('realmId');
    });
});
