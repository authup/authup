/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { injectStore } from '@authup/client-web-kit';
import { AFormRealmPicker, AFormSubmit } from '@authup/client-web-components';
import type { FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { RouterView } from 'vue-router';
import { mountPage } from '../utils/index.ts';

const PATH_ID = '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e';

const collection = () => ({ data: [], meta: { total: 0 } });

async function createFolder(realmName: string) {
    const record = (request: FakeRequest) => ({ data: { id: PATH_ID, ...(request.body as Record<string, unknown>) }, meta: {} });

    const { wrapper, httpClient } = await mountPage('/paths/add', {
        'GET /paths': collection,
        'GET /realms': collection,
        'POST /paths': record,
        '*': collection,
    }, undefined, {
        root: defineComponent({
            setup() {
                injectStore().realm = { id: `${realmName}-id`, name: realmName };

                return () => h(RouterView);
            },
        }),
    });

    const picksRealm = wrapper.findComponent(AFormRealmPicker).exists();

    wrapper.findComponent({ name: 'ANameInput' }).vm.$emit('update:modelValue', 'forum');
    await flushPromises();
    wrapper.findComponent(AFormSubmit).vm.$emit('submit');
    await flushPromises();

    const body = httpClient.requests.find((request) => request.method === 'POST' && request.url.replace(/^\//, '') === 'paths')?.body;

    wrapper.unmount();

    return { body, picksRealm };
}

it('should let a master admin create a global folder', async () => {
    const { body, picksRealm } = await createFolder('master');

    expect(picksRealm).toBe(true);
    expect(body).toMatchObject({ name: 'forum', realmId: null });
});
