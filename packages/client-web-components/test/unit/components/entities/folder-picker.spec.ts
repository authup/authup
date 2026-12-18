/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '@authup/access';
import type { FakeClient, FakeRequest } from '@authup/core-http-kit/testing';
import type { VueWrapper } from '@vue/test-utils';
import { flushPromises } from '@vue/test-utils';
import { VCButton } from '@vuecs/button';
import {
    afterEach,
    describe,
    expect,
    it,
} from 'vitest';
import type { Component } from 'vue';
import AClientForm from '../../../../src/components/entities/client/AClientForm.vue';
import { AFormPathPicker } from '../../../../src/components/entities/path/index.ts';
import APermissionForm from '../../../../src/components/entities/permission/APermissionForm.vue';
import APolicyForm from '../../../../src/components/entities/policy/APolicyForm.vue';
import { AFormRealmPicker } from '../../../../src/components/entities/realm/index.ts';
import ARoleForm from '../../../../src/components/entities/role/ARoleForm.vue';
import AUserForm from '../../../../src/components/entities/user/AUserForm.vue';
import { AFormSubmit } from '../../../../src/components/utility/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const ENTITY_ID = '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e';
const REALM_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11';
const GLOBAL_PATH_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c12';
const REALM_PATH_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c13';

const PATHS = [
    {
        id: GLOBAL_PATH_ID,
        name: 'mods',
        displayName: null,
        path: 'forum/mods',
        realmId: null,
    },
    {
        id: REALM_PATH_ID,
        name: 'mods',
        displayName: 'Moderators',
        path: 'forum/mods',
        realmId: REALM_ID,
    },
];

type FormCase = {
    name: string,
    component: Component,
    collection: string,
    props?: Record<string, unknown>,
    record?: Record<string, unknown>
};

const DEFINITION_FORMS : FormCase[] = [
    {
        name: 'ARoleForm',
        component: ARoleForm,
        collection: 'roles',
    },
    {
        name: 'APermissionForm',
        component: APermissionForm,
        collection: 'permissions',
    },
    {
        name: 'APolicyForm',
        component: APolicyForm,
        collection: 'policies',
        props: { type: BuiltInPolicyType.REALM_MATCH },
        record: { type: BuiltInPolicyType.REALM_MATCH, invert: false },
    },
];

const FORMS : FormCase[] = [
    ...DEFINITION_FORMS,
    {
        name: 'AUserForm',
        component: AUserForm,
        collection: 'users',
        record: { email: 'jane@example.com', active: true },
    },
    {
        name: 'AClientForm',
        component: AClientForm,
        collection: 'clients',
        record: { authMethod: 'none', active: true },
    },
];

const mounted : VueWrapper[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }
});

async function mountForm(entry: FormCase, props: Record<string, unknown> = {}) {
    const write = (request: FakeRequest) => ({
        data: {
            id: ENTITY_ID,
            ...(request.body as Record<string, unknown>),
            updatedAt: '2026-01-02T00:00:00.000Z',
        },
        meta: {},
    });

    const { wrapper, httpClient } = mountKitComponent(entry.component, { ...entry.props, ...props }, {
        'GET /paths': () => ({ data: PATHS, meta: { total: PATHS.length } }),
        [`POST /${entry.collection}`]: write,
        [`POST /${entry.collection}/:id`]: write,
        'GET /policies/@types': () => ({
            data: [{
                type: 'plainType',
                builtIn: false,
                options: null,
                data: {},
            }],
            meta: { total: 1 },
        }),
        '*': () => ({ data: [], meta: { total: 0 } }),
    }, { translatorLocale: 'en' });

    mounted.push(wrapper);

    await flushPromises();

    return { wrapper, httpClient };
}

const buildRecord = (entry: FormCase, input: Record<string, unknown>) => ({
    id: ENTITY_ID,
    name: 'alpha',
    displayName: null,
    description: null,
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...entry.record,
    ...input,
});

function readPathQueries(httpClient: FakeClient) {
    return httpClient.requests
        .map((request) => decodeURIComponent(request.url))
        .filter((url) => url.replace(/^\//, '').startsWith('paths'));
}

async function submit(wrapper: VueWrapper, httpClient: FakeClient, collection: string) {
    await flushPromises();
    wrapper.findComponent(AFormSubmit).vm.$emit('submit');
    await flushPromises();

    return httpClient.requests.findLast((request) => request.method === 'POST' &&
        request.url.replace(/^\//, '').startsWith(collection))?.body as Record<string, unknown>;
}

const findRows = (wrapper: VueWrapper) => wrapper.findComponent(AFormPathPicker).findAll('.vc-list-item');

describe('AFormPathPicker', () => {
    it('should list folders by full path and mark the global ones, selected or not', async () => {
        for (const value of ['', GLOBAL_PATH_ID]) {
            const { wrapper } = mountKitComponent(
                AFormPathPicker,
                { value },
                { 'GET /paths': () => ({ data: PATHS, meta: { total: PATHS.length } }) },
                { translatorLocale: 'en' },
            );

            mounted.push(wrapper);
            await flushPromises();

            const [global, realm] = wrapper.findAll('.vc-list-item');

            expect(global!.text()).toContain('forum/mods');
            expect(global!.text()).toContain('Global');
            expect(realm!.text()).toContain('forum/mods');
            expect(realm!.text()).toContain('Moderators');
            expect(realm!.text()).not.toContain('Global');
        }
    });
});

describe.each(FORMS)('folder of $name', (entry) => {
    it('should offer the folders of the realm of the row and global ones', async () => {
        const { httpClient } = await mountForm(entry, { entity: buildRecord(entry, { realmId: REALM_ID, pathId: null }) });

        expect(readPathQueries(httpClient)).toHaveLength(1);
        expect(readPathQueries(httpClient)[0]).toContain(`in(realmId,'${REALM_ID}',null)`);
    });

    it('should keep the folder of a record submitted unchanged', async () => {
        for (const pathId of [GLOBAL_PATH_ID, null]) {
            const { wrapper, httpClient } = await mountForm(entry, { entity: buildRecord(entry, { realmId: REALM_ID, pathId }) });

            expect(await submit(wrapper, httpClient, entry.collection)).toHaveProperty('pathId', pathId);
        }
    });

    it('should file the record, and unfile it with null', async () => {
        const { wrapper, httpClient } = await mountForm(entry, { entity: buildRecord(entry, { realmId: REALM_ID, pathId: GLOBAL_PATH_ID }) });

        await findRows(wrapper)[1]!.findComponent(VCButton).trigger('click');
        expect(await submit(wrapper, httpClient, entry.collection)).toHaveProperty('pathId', REALM_PATH_ID);

        await findRows(wrapper)[1]!.findComponent(VCButton).trigger('click');
        expect(await submit(wrapper, httpClient, entry.collection)).toHaveProperty('pathId', null);
    });
});

describe.each(DEFINITION_FORMS)('folder of a global row in $name', (entry) => {
    it('should offer global folders only', async () => {
        for (const props of [{}, { entity: buildRecord(entry, { realmId: null, pathId: null }) }]) {
            const { httpClient } = await mountForm(entry, props);

            expect(readPathQueries(httpClient)).toHaveLength(1);
            expect(readPathQueries(httpClient)[0]).toContain('in(realmId,null)');
        }
    });

    it('should drop the folder and offer those of the new realm when the realm changes', async () => {
        const { wrapper, httpClient } = await mountForm(entry);

        await findRows(wrapper)[0]!.findComponent(VCButton).trigger('click');
        wrapper.findComponent(AFormRealmPicker).vm.$emit('change', [REALM_ID]);
        await flushPromises();

        expect(readPathQueries(httpClient).at(-1)).toContain(`in(realmId,'${REALM_ID}',null)`);

        await findRows(wrapper)[1]!.findComponent(VCButton).trigger('click');
        wrapper.findComponent(AFormRealmPicker).vm.$emit('change', []);
        await flushPromises();

        expect(readPathQueries(httpClient).at(-1)).toContain('in(realmId,null)');
        expect(await submit(wrapper, httpClient, entry.collection)).toMatchObject({ realmId: null, pathId: null });
    });
});

it('should offer the folders of the row, not of the realm handed to an existing global role', async () => {
    const { httpClient } = await mountForm(DEFINITION_FORMS[0]!, {
        realmId: REALM_ID,
        entity: buildRecord(DEFINITION_FORMS[0]!, { realmId: null, pathId: null }),
    });

    expect(readPathQueries(httpClient)[0]).toContain('in(realmId,null)');
});

describe('APolicyForm', () => {
    it.each([true, false])('should disable the folder picker by the built-in flag (%s)', async (builtIn) => {
        const entry = DEFINITION_FORMS[2]!;
        const { wrapper } = await mountForm(entry, {
            entity: buildRecord(entry, {
                builtIn,
                realmId: null,
                pathId: null,
            }),
        });

        expect(!!wrapper.findComponent(AFormPathPicker).element.closest('fieldset:disabled')).toBe(builtIn);
    });

    it('should write the folder of a custom type as a column, never as an option', async () => {
        const entry : FormCase = {
            name: 'custom',
            component: APolicyForm,
            collection: 'policies',
            record: { type: 'plainType', invert: false },
        };
        const { wrapper, httpClient } = await mountForm(entry, {
            entity: buildRecord(entry, {
                realmId: null,
                pathId: GLOBAL_PATH_ID,
                path: PATHS[0],
                threshold: 5,
            }),
        });

        await findRows(wrapper)[0]!.findComponent(VCButton).trigger('click');

        const body = await submit(wrapper, httpClient, 'policies');

        expect(body).toMatchObject({ pathId: null, threshold: 5 });
        expect(body).not.toHaveProperty('path');
    });
});
