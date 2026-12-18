/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { FakeClient, FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import APathForm from '../../../../src/components/entities/path/APathForm.vue';
import { AFormPathPicker, APaths } from '../../../../src/components/entities/path/index.ts';
import { AFormRealmPicker } from '../../../../src/components/entities/realm/index.ts';
import { AFormSubmit } from '../../../../src/components/utility/index.ts';
import { injectStore } from '@authup/client-web-kit';
import { mountKitComponent } from '../../../utils/index.ts';

const REALM_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11';
const PARENT_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c12';

const collectionHandler = () => ({
    data: [],
    meta: {
        total: 0,
        limit: 10,
        offset: 0,
    },
});

function mountForm(props: Record<string, any> = { realmId: REALM_ID }) {
    return mountKitComponent(APathForm, props, {
        // the parent picker is an entity collection
        'GET /paths': collectionHandler,
        'GET /realms': collectionHandler,
        'POST /paths': (request: FakeRequest) => ({
            data: {
                id: '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e',
                ...(request.body as Record<string, any>),
            },
            meta: {},
        }),
    }, { translatorLocale: 'en' });
}

function findCreateRequest(httpClient: FakeClient) : FakeRequest | undefined {
    return httpClient.requests.find(
        (request) => request.method === 'POST' &&
            new URL(request.url, 'http://localhost').pathname === '/paths',
    );
}

function findCollectionRequests(httpClient: FakeClient) : FakeRequest[] {
    return httpClient.requests.filter(
        (request) => request.method === 'GET' &&
            new URL(request.url, 'http://localhost').pathname === '/paths',
    );
}

describe('APathForm', () => {
    it('should post the segment name, a null parent and the realm', async () => {
        const { wrapper, httpClient } = mountForm();

        await flushPromises();

        await wrapper.findComponent({ name: 'ANameInput' }).emit('update:modelValue', 'berlin');
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = findCreateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).toMatchObject({
            name: 'berlin',
            parentId: null,
            realmId: REALM_ID,
        });

        wrapper.unmount();
    });

    // `path` is derived by the server from the parent chain, so the form
    // neither holds nor submits it.
    it('should never send the derived path', async () => {
        const { wrapper, httpClient } = mountForm();

        await flushPromises();

        await wrapper.findComponent({ name: 'ANameInput' }).emit('update:modelValue', 'berlin');
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = findCreateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).not.toHaveProperty('path');

        wrapper.unmount();
    });

    it('should create a global folder under a global parent without a realm', async () => {
        const { wrapper, httpClient } = mountForm({});

        await flushPromises();

        expect(wrapper.text()).toContain('Without a realm, the folder is global.');

        const requests = findCollectionRequests(httpClient);

        expect(requests).toHaveLength(1);
        expect(decodeURIComponent(requests[0]!.url)).toContain('filter=in(realmId,null)');

        wrapper.findComponent({ name: 'ANameInput' }).vm.$emit('update:modelValue', 'forum');
        wrapper.findComponent(AFormPathPicker).vm.$emit('change', [PARENT_ID]);
        await flushPromises();

        wrapper.findComponent(AFormSubmit).vm.$emit('submit');
        await flushPromises();

        expect(findCreateRequest(httpClient)!.body).toMatchObject({
            name: 'forum',
            parentId: PARENT_ID,
            realmId: null,
        });

        wrapper.unmount();
    });

    it('should drop the parent and offer those of the new realm when the realm changes', async () => {
        const { wrapper, httpClient } = mountForm({});

        await flushPromises();

        wrapper.findComponent({ name: 'ANameInput' }).vm.$emit('update:modelValue', 'forum');
        wrapper.findComponent(AFormPathPicker).vm.$emit('change', [PARENT_ID]);
        await flushPromises();

        wrapper.findComponent(AFormRealmPicker).vm.$emit('change', [REALM_ID]);
        await flushPromises();

        // never a mix of both trees: the server refuses a parent of another one
        expect(decodeURIComponent(findCollectionRequests(httpClient).at(-1)!.url)).toContain(`filter=in(realmId,'${REALM_ID}')`);

        wrapper.findComponent(AFormSubmit).vm.$emit('submit');
        await flushPromises();

        expect(findCreateRequest(httpClient)!.body).toMatchObject({ parentId: null, realmId: REALM_ID });

        wrapper.unmount();
    });

    describe('of a root actor managing a realm', () => {
        const MANAGED = { id: REALM_ID, name: 'tenant' };
        const OTHER = { id: '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c13', name: 'other' };

        async function mountManaged(managed: typeof MANAGED | null = MANAGED) {
            const mounted = mountForm({});
            const store = injectStore(mounted.pinia, mounted.wrapper.vm.$.appContext.app);

            store.realm = { id: '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c14', name: 'master' };
            store.setRealmManagement(managed);
            await flushPromises();

            const { wrapper, httpClient } = mounted;

            wrapper.findComponent({ name: 'ANameInput' }).vm.$emit('update:modelValue', 'forum');
            await flushPromises();

            return {
                wrapper,
                store,
                parentRead: () => decodeURIComponent(findCollectionRequests(httpClient).at(-1)!.url),
                async create() {
                    wrapper.findComponent(AFormSubmit).vm.$emit('submit');
                    await flushPromises();

                    return findCreateRequest(httpClient)!.body;
                },
            };
        }

        it('should start from the managed realm, named above the picker', async () => {
            const {
                wrapper,
                parentRead,
                create,
            } = await mountManaged();

            expect(wrapper.findComponent(AFormRealmPicker).props('value')).toEqual(REALM_ID);
            expect(wrapper.find('[data-realm-selected]').text()).toContain('tenant');
            expect(parentRead()).toContain(`filter=in(realmId,'${REALM_ID}')`);

            wrapper.findComponent(AFormPathPicker).vm.$emit('change', [PARENT_ID]);
            await flushPromises();

            expect(await create()).toMatchObject({ realmId: REALM_ID, parentId: PARENT_ID });

            wrapper.unmount();
        });

        it('should create a global folder once the realm is removed', async () => {
            const {
                wrapper,
                parentRead,
                create,
            } = await mountManaged();

            await wrapper.find('[data-realm-selected] button').trigger('click');
            await flushPromises();

            expect(wrapper.find('[data-realm-selected]').exists()).toBe(false);
            expect(wrapper.findComponent(AFormRealmPicker).exists()).toBe(true);
            expect(parentRead()).toContain('filter=in(realmId,null)');
            expect(await create()).toMatchObject({ realmId: null });

            wrapper.unmount();
        });

        it('should follow another managed realm while the picker is untouched', async () => {
            const {
                wrapper,
                store,
                create,
            } = await mountManaged();

            store.setRealmManagement(OTHER);
            await flushPromises();

            expect(wrapper.find('[data-realm-selected]').text()).toContain('other');
            expect(await create()).toMatchObject({ realmId: OTHER.id });

            wrapper.unmount();
        });

        it.each([
            ['a cleared realm', [], null],
            ['a picked realm', [REALM_ID], REALM_ID],
        ])('should keep %s when the managed realm changes', async (_name, input, expected) => {
            const {
                wrapper,
                store,
                create,
            } = await mountManaged();

            wrapper.findComponent(AFormRealmPicker).vm.$emit('change', input);
            store.setRealmManagement(OTHER);
            await flushPromises();

            expect(await create()).toMatchObject({ realmId: expected });

            wrapper.unmount();
        });
    });

    it('should offer global parents to an existing global folder, whatever realm is given', async () => {
        const { wrapper, httpClient } = mountForm({
            realmId: REALM_ID,
            entity: {
                id: '0d7b1c2e-3f4a-4b5c-8d6e-7f8a9b0c1d2e',
                name: 'forum',
                path: 'forum',
                parentId: null,
                realmId: null,
            },
        });

        await flushPromises();

        const requests = findCollectionRequests(httpClient);

        expect(requests).toHaveLength(1);
        expect(decodeURIComponent(requests[0]!.url)).toContain('and(in(realmId,null),not(');
        expect(wrapper.findComponent(AFormRealmPicker).exists()).toBe(false);

        wrapper.unmount();
    });

    it('should scope the parent picker to the realm it was given', async () => {
        const { wrapper, httpClient } = mountForm();

        await flushPromises();

        expect(wrapper.findComponent(AFormPathPicker).exists()).toBe(true);

        const requests = findCollectionRequests(httpClient);

        expect(requests.length).toBeGreaterThan(0);
        expect(decodeURIComponent(requests[0]!.url)).toContain(`in(realmId,'${REALM_ID}')`);

        wrapper.unmount();
    });

    // #3632: the server refuses a folder as its own parent or under its own
    // subtree, so the picker does not offer those rows in the first place
    it('should not offer the folder itself or its subtree as a parent', async () => {
        const { wrapper, httpClient } = mountForm({
            realmId: REALM_ID,
            entity: {
                id: '0d7b1c2e-3f4a-4b5c-8d6e-7f8a9b0c1d2e',
                name: 'sales',
                path: 'sales',
                parentId: null,
                realmId: REALM_ID,
            },
        });

        await flushPromises();

        const requests = findCollectionRequests(httpClient);

        expect(requests.length).toBeGreaterThan(0);
        expect(decodeURIComponent(requests[0]!.url))
            .toContain(`and(in(realmId,'${REALM_ID}'),not(or(eq(path,'sales'),startsWith(path,'sales/'))))`);

        wrapper.unmount();
    });
});

describe('APaths', () => {
    // The path schema allows no filter on `name`, so the collection's default
    // search condition would answer `keyNotAllowed` (400). The collection
    // declares its own `queryFilters` hook over the derived full path and the
    // display name instead.
    it('should search the derived path and the display name, never the segment name', async () => {
        const { wrapper, httpClient } = mountKitComponent(APaths, {}, { 'GET /paths': collectionHandler });

        await flushPromises();

        const collection = wrapper.vm as unknown as {
            load: (input: { filters: Record<string, string> }) => Promise<void>
        };

        await collection.load({ filters: { name: 'berlin' } });
        await flushPromises();

        const requests = findCollectionRequests(httpClient);
        const url = decodeURIComponent(requests[requests.length - 1]!.url);

        expect(url).toContain('contains(path,\'berlin\')');
        expect(url).toContain('contains(displayName,\'berlin\')');
        expect(url).not.toContain('contains(name,\'berlin\')');

        wrapper.unmount();
    });
});
