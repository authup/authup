/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { FakeClient, FakeRequest } from '@authup/core-http-kit/testing';
import type { Client } from '@authup/core-kit';
import { ClientAuthMethod, IdentityProviderProtocol } from '@authup/core-kit';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';
import AClientForm from '../../../../src/components/entities/client/AClientForm.vue';
import AIdentityProviderBasicFields from '../../../../src/components/entities/identity-provider/AIdentityProviderBasicFields.vue';
import AIdentityProviderForm from '../../../../src/components/entities/identity-provider/AIdentityProviderForm.vue';
import AIdentityProviderLdapForm from '../../../../src/components/entities/identity-provider/AIdentityProviderLdapForm.vue';
import AIdentityProviderOAuth2Form from '../../../../src/components/entities/identity-provider/AIdentityProviderOAuth2Form.vue';
import AKeyForm from '../../../../src/components/entities/key/AKeyForm.vue';
import APathForm from '../../../../src/components/entities/path/APathForm.vue';
import AFormPolicyPicker from '../../../../src/components/entities/policy/AFormPolicyPicker.vue';
import ARoleForm from '../../../../src/components/entities/role/ARoleForm.vue';
import AScopeForm from '../../../../src/components/entities/scope/AScopeForm.vue';
import ATrustAnchorForm from '../../../../src/components/entities/trust-anchor/ATrustAnchorForm.vue';
import AUserForm from '../../../../src/components/entities/user/AUserForm.vue';
import { AFormSubmit } from '../../../../src/components/utility/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const REALM_A = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11';
const REALM_B = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c12';
const PICK_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c13';

type Fields = Record<string, { $model: { value: unknown } }>;

const collection = () => ({ data: [], meta: { total: 0 } });

const create = (request: FakeRequest) => ({
    data: { id: PICK_ID, ...(request.body as Record<string, unknown>) },
    meta: {},
});

const collections = ['/clients', '/identity-providers', '/keys', '/paths', '/policies', '/realms', '/roles', '/scopes', '/trust-anchors', '/users'];

function mountForm(component: Component, props: Record<string, unknown>) {
    return mountKitComponent(component, props as never, Object.fromEntries(collections.flatMap((path) => [
        [`GET ${path}`, collection],
        [`POST ${path}`, create],
        [`POST ${path}/:id`, create],
    ])));
}

type Wrapper = ReturnType<typeof mountForm>['wrapper'];

const fieldsOf = (wrapper: { vm: unknown }) => (wrapper.vm as { v: { fields: Fields } }).v.fields;

/** Set a field as its input would. */
function setField(wrapper: { vm: unknown }, key: string, value: unknown) {
    fieldsOf(wrapper)[key]!.$model.value = value;
}

function findWrite(httpClient: FakeClient) {
    return httpClient.requests.findLast((request) => request.method === 'POST' && collections
        .some((path) => new URL(request.url, 'http://localhost').pathname.startsWith(path)))?.body as Record<string, unknown>;
}

async function submit(wrapper: Wrapper) {
    await flushPromises();
    wrapper.findComponent(AFormSubmit).vm.$emit('submit');
    await flushPromises();
}

function assignProviderName(wrapper: Wrapper) {
    const basic = wrapper.findComponent(AIdentityProviderBasicFields);

    (basic.vm as unknown as { assign: (input: Record<string, unknown>) => void }).assign({ name: 'provider' });
}

const cases : {
    name: string,
    component: Component,
    props?: Record<string, unknown>,
    fill?: (wrapper: Wrapper) => void
}[] = [
    { name: 'AClientForm', component: AClientForm },
    {
        name: 'AUserForm',
        component: AUserForm,
        props: { canManage: true },
    },
    { name: 'ARoleForm', component: ARoleForm },
    { name: 'AScopeForm', component: AScopeForm },
    { name: 'AKeyForm', component: AKeyForm },
    {
        name: 'APathForm',
        component: APathForm,
        fill: (wrapper) => setField(wrapper, 'name', 'folder'),
    },
    {
        name: 'ATrustAnchorForm',
        component: ATrustAnchorForm,
        fill: (wrapper) => setField(wrapper, 'certificate', 'A'.repeat(64)),
    },
    // the other sections are required fields of no concern here
    {
        name: 'AIdentityProviderOAuth2Form',
        component: AIdentityProviderOAuth2Form,
        props: { protocol: IdentityProviderProtocol.OIDC, sections: ['general', 'enrollment', 'submit'] },
        fill: assignProviderName,
    },
    {
        name: 'AIdentityProviderLdapForm',
        component: AIdentityProviderLdapForm,
        props: { sections: ['general', 'enrollment', 'submit'] },
        fill: assignProviderName,
    },
];

describe.each(cases)('$name in a managed realm', ({
    component,
    props,
    fill,
}) => {
    it('should create the record in the realm given', async () => {
        const { wrapper, httpClient } = mountForm(component, { ...props, realmId: REALM_B });

        await flushPromises();
        fill?.(wrapper);
        await submit(wrapper);

        expect(findWrite(httpClient)).toHaveProperty('realmId', REALM_B);
    });

    it('should follow a realm changed while the form is open', async () => {
        const { wrapper, httpClient } = mountForm(component, { ...props, realmId: REALM_A });

        await flushPromises();
        fill?.(wrapper);
        await wrapper.setProps({ realmId: REALM_B } as never);
        await submit(wrapper);

        expect(findWrite(httpClient)).toHaveProperty('realmId', REALM_B);
    });

    it('should not keep the previous realm once none is given', async () => {
        const { wrapper, httpClient } = mountForm(component, { ...props, realmId: REALM_A });

        await flushPromises();
        fill?.(wrapper);
        await wrapper.setProps({ realmId: null } as never);
        await submit(wrapper);

        const body = findWrite(httpClient);

        // a form that needs a realm asks for one instead of submitting
        if (body) {
            expect(body.realmId || null).toBeNull();
        } else {
            expect(fieldsOf(wrapper).realmId!.$model.value).toEqual('');
        }
    });
});

describe('picks bound to the realm', () => {
    it.each([
        {
            name: 'AClientForm',
            component: AClientForm,
            picks: ['pathId', 'accessPolicyId'],
        },
        {
            name: 'AUserForm',
            component: AUserForm,
            props: { canManage: true },
            picks: ['pathId'],
        },
        {
            name: 'ARoleForm',
            component: ARoleForm,
            picks: ['pathId'],
        },
        {
            name: 'APathForm',
            component: APathForm,
            picks: ['parentId'],
        },
    ])('should drop those of $name when the realm changes, and nothing else typed in', async ({
        component,
        props,
        picks,
    }) => {
        const { wrapper, httpClient } = mountForm(component, { ...props, realmId: REALM_A });

        await flushPromises();
        setField(wrapper, 'name', 'typed-in');
        picks.forEach((pick) => setField(wrapper, pick, PICK_ID));

        await wrapper.setProps({ realmId: REALM_B } as never);
        await submit(wrapper);

        const body = findWrite(httpClient);

        expect(body).toMatchObject({ name: 'typed-in', realmId: REALM_B });
        picks.forEach((pick) => expect(body[pick] ?? null).toBeNull());
    });

    it('should drop the enrollment policy of an identity provider', async () => {
        const { wrapper, httpClient } = mountForm(AIdentityProviderLdapForm, {
            realmId: REALM_A,
            sections: ['general', 'enrollment', 'submit'],
        });

        await flushPromises();
        assignProviderName(wrapper);
        wrapper.findComponent(AFormPolicyPicker).vm.$emit('change', [PICK_ID]);
        await wrapper.setProps({ realmId: REALM_B } as never);
        await submit(wrapper);

        expect(findWrite(httpClient)).toMatchObject({
            name: 'provider',
            realmId: REALM_B,
            enrollmentPolicyId: null,
        });
    });
});

describe('a realm changed while the form is open', () => {
    const readsOf = (httpClient: FakeClient, path: string) => httpClient.requests
        .filter((request) => request.method === 'GET' && new URL(request.url, 'http://localhost').pathname === path)
        .map((request) => decodeURIComponent(request.url));

    it.each([
        {
            name: 'AClientForm',
            component: AClientForm,
            paths: ['/paths', '/policies'],
        },
        {
            name: 'AUserForm',
            component: AUserForm,
            props: { canManage: true },
            paths: ['/paths'],
        },
        {
            name: 'ARoleForm',
            component: ARoleForm,
            paths: ['/paths'],
        },
        {
            name: 'APathForm',
            component: APathForm,
            paths: ['/paths'],
        },
        {
            name: 'AIdentityProviderLdapForm',
            component: AIdentityProviderLdapForm,
            props: { sections: ['enrollment'] },
            paths: ['/policies'],
        },
    ])('should offer the folders and policies of the new one in $name', async ({
        component,
        props,
        paths,
    }) => {
        const { wrapper, httpClient } = mountForm(component, { ...props, realmId: REALM_A });

        await flushPromises();
        await wrapper.setProps({ realmId: REALM_B } as never);
        await flushPromises();

        paths.forEach((path) => expect(readsOf(httpClient, path).at(-1)).toContain(REALM_B));
    });

    it.each([
        {
            name: 'AUserForm',
            component: AUserForm,
            props: { canManage: true },
            pick: 'pathId',
        },
        {
            name: 'ARoleForm',
            component: ARoleForm,
            pick: 'pathId',
        },
        { name: 'AScopeForm', component: AScopeForm },
        { name: 'AKeyForm', component: AKeyForm },
        {
            name: 'APathForm',
            component: APathForm,
            pick: 'parentId',
        },
    ])('should keep the realm $name was created in when the create is under way', async ({
        component,
        props,
        pick,
    }) => {
        const { wrapper, httpClient } = mountForm(component, { ...props, realmId: REALM_A });

        await flushPromises();
        setField(wrapper, 'name', 'created');

        if (pick) {
            setField(wrapper, pick, PICK_ID);
        }

        await flushPromises();
        wrapper.findComponent(AFormSubmit).vm.$emit('submit');
        await wrapper.setProps({ realmId: REALM_B } as never);
        await submit(wrapper);

        expect(httpClient.requests.filter((request) => request.method === 'POST')).toHaveLength(2);
        expect(findWrite(httpClient)).toMatchObject({ realmId: REALM_A, ...(pick ? { [pick]: PICK_ID } : {}) });
    });
});

it('should start from the folder and policy of a client template in the same realm only', async () => {
    const entity = {
        name: 'template',
        realmId: REALM_A,
        pathId: PICK_ID,
        accessPolicyId: PICK_ID,
    } as Client;

    for (const [realmId, pick] of [[REALM_A, PICK_ID], [REALM_B, null]]) {
        const { wrapper } = mountForm(AClientForm, { entity, realmId });

        await flushPromises();

        expect(fieldsOf(wrapper).pathId!.$model.value).toEqual(pick);
        expect(fieldsOf(wrapper).accessPolicyId!.$model.value).toEqual(pick);
    }
});

it('should leave an existing client in its realm, with its folder', async () => {
    const entity = {
        id: PICK_ID,
        name: 'existing',
        realmId: REALM_A,
        pathId: PICK_ID,
        authMethod: ClientAuthMethod.NONE,
        active: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
    } as Client;
    const { wrapper, httpClient } = mountForm(AClientForm, { entity, realmId: REALM_A });

    await flushPromises();
    await wrapper.setProps({ realmId: REALM_B } as never);
    await submit(wrapper);

    expect(findWrite(httpClient)).toMatchObject({ realmId: REALM_A, pathId: PICK_ID });
    expect(httpClient.requests.some((request) => decodeURIComponent(request.url).includes(REALM_B))).toBe(false);
});

it('should hand the realm of AIdentityProviderForm to the form of the protocol', async () => {
    const { wrapper } = mountForm(AIdentityProviderForm, {
        realmId: REALM_B,
        entity: { protocol: IdentityProviderProtocol.LDAP },
    });

    await flushPromises();

    expect(wrapper.findComponent(AIdentityProviderLdapForm).props('realmId')).toEqual(REALM_B);
});
