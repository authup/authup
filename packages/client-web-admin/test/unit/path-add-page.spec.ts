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
import { Suspense, defineComponent, h } from 'vue';
import { RouterView } from 'vue-router';
import { adminSections, buildAdminRoutes } from '../../src/index.ts';
import { mountWithAdminContext } from '../utils/index.ts';

const REALM_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11';
const PATH_ID = '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e';

const collection = () => ({ data: [], meta: { total: 0 } });

async function createFolder(clearRealm = false) {
    const record = (request: FakeRequest) => ({ data: { id: PATH_ID, ...(request.body as Record<string, unknown>) }, meta: {} });

    const host = defineComponent({
        setup() {
            const store = injectStore();

            store.realm = { id: 'master-id', name: 'master' };
            store.setRealmManagement({ id: REALM_ID, name: 'tenant' });

            return () => h(Suspense, null, { default: () => h(RouterView) });
        },
    });

    const { wrapper, httpClient } = await mountWithAdminContext(host, {
        path: '/paths/add',
        routes: buildAdminRoutes({ sections: adminSections }),
        handlers: {
            'GET /paths': collection,
            'GET /realms': collection,
            'POST /paths': record,
            '*': collection,
        },
    });

    const picker = wrapper.findComponent(AFormRealmPicker);

    if (clearRealm) {
        picker.vm.$emit('change', []);
        await flushPromises();
    }

    wrapper.findComponent({ name: 'ANameInput' }).vm.$emit('update:modelValue', 'forum');
    await flushPromises();
    wrapper.findComponent(AFormSubmit).vm.$emit('submit');
    await flushPromises();

    const body = httpClient.requests.find((request) => request.method === 'POST' && request.url.replace(/^\//, '') === 'paths')?.body;

    wrapper.unmount();

    return body;
}

it('should create in the managed realm by default', async () => {
    expect(await createFolder()).toMatchObject({ name: 'forum', realmId: REALM_ID });
});

it('should create a global folder once the realm is cleared', async () => {
    expect(await createFolder(true)).toMatchObject({ name: 'forum', realmId: null });
});
