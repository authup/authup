/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityProvider, OAuth2IdentityProvider } from '@authup/core-kit';
import { IdentityProviderProtocol } from '@authup/core-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { FakeClient, FakeRequest } from '@authup/core-http-kit/testing';
import { defineQuery } from '@rapiq/core';
import { flushPromises, mount } from '@vue/test-utils';
import vuecs from '@vuecs/core';
import { VCFormInput, VCFormSwitch } from '@vuecs/forms';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import AIdentityProviderBasicFields from '../../../../../src/components/entities/identity-provider/AIdentityProviderBasicFields.vue';
import AIdentityProviderOAuth2Form from '../../../../../src/components/entities/identity-provider/AIdentityProviderOAuth2Form.vue';
import { AFormInputList, ANameInput } from '../../../../../src/components/utility/index.ts';
import { install } from '@authup/client-web-kit';
import type { Options } from '@authup/client-web-kit';

const noop = () => undefined;

function createEntity() : IdentityProvider {
    return {
        id: 'f0b1e948-4e69-4b7e-9f0c-1a2b3c4d5e6f',
        name: 'old-name',
        displayName: null,
        protocol: IdentityProviderProtocol.OAUTH2,
        preset: null,
        enabled: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        realmId: 'realm-1',
        realm: {
            id: 'realm-1',
            name: 'master',
            displayName: null,
            description: null,
            builtIn: true,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
        },
        // oauth2 extra attributes (EA) as returned by the API
        clientId: 'client-id',
        clientSecret: 'client-secret',
        tokenUrl: 'https://idp.example.com/oauth/token',
        authorizeUrl: 'https://idp.example.com/oauth/authorize',
        scope: 'openid profile',
    } as IdentityProvider;
}

function mountComponent(
    component: any,
    entity: IdentityProvider | undefined,
    props: Record<string, unknown> = {},
    slots: Record<string, string> = {},
) {
    const pinia = createPinia();
    const httpClient = createFakeClient({
        handlers: {
            'POST /identity-providers/:id': (request: FakeRequest) => ({
                data: {
                    ...entity,
                    ...(request.body as Record<string, any>),
                    updatedAt: '2026-01-02T00:00:00.000Z',
                },
                meta: {},
            }),
        },
    });

    const options : Options = {
        baseURL: 'http://fake.test',
        httpClient,
        pinia,
        isServer: true,
        cookieGet: noop,
        cookieSet: noop,
        cookieUnset: noop,
    };

    const wrapper = mount(component, {
        props: { entity, ...props },
        slots,
        global: {
            components: { VCIcon: { render: () => null } },
            stubs: {
                // the enrollment policy picker is a network-backed entity
                // collection; the stub declares its props so hydration is
                // assertable
                AFormPolicyPicker: {
                    name: 'AFormPolicyPicker',
                    props: ['value', 'query'],
                    template: '<div class="policy-picker-stub" />',
                },
            },
            plugins: [
                pinia,
                [vuecs, {}],
                [{ install }, options],
            ],
        },
    });

    return { wrapper, httpClient };
}

function mountForm(entity: IdentityProvider | undefined, props: Record<string, unknown> = {}, slots: Record<string, string> = {}) {
    return mountComponent(AIdentityProviderOAuth2Form, entity, props, slots);
}

/** The rendered order: each built-in section and the submit button by their key, a custom block as `custom`. */
function readOrder(wrapper: ReturnType<typeof mountForm>['wrapper']) : string[] {
    return wrapper.findAll('[data-section], .custom-section')
        .map((el) => el.attributes('data-section') ?? 'custom');
}

describe('AIdentityProviderOAuth2Form sections', () => {
    it('should render its sections in their default order, then the submit button', async () => {
        const { wrapper } = mountForm(createEntity());

        await flushPromises();

        expect(readOrder(wrapper)).toEqual(['general', 'enrollment', 'security', 'endpoints', 'submit']);
    });

    it('should follow the given order with a custom section', async () => {
        const { wrapper } = mountForm(
            createEntity(),
            { sections: ['security', 'x', 'general', 'submit'] },
            { 'section-x': '<section class="custom-section" />' },
        );

        await flushPromises();

        expect(readOrder(wrapper)).toEqual(['security', 'custom', 'general', 'submit']);
    });

    it('should prefill a new provider\'s name from its preset', async () => {
        const { wrapper } = mountForm(undefined, { preset: 'github' });

        await flushPromises();

        expect(wrapper.findComponent(ANameInput).props('modelValue')).toEqual('github');
    });

    it('should prefill the name when a host shows General only later', async () => {
        const { wrapper } = mountForm(undefined, { preset: 'github', sections: ['submit'] });

        await flushPromises();
        await wrapper.setProps({ sections: ['general', 'submit'] });
        await flushPromises();

        expect(wrapper.findComponent(ANameInput).props('modelValue')).toEqual('github');
    });
});

function findUpdateRequest(httpClient: FakeClient) : FakeRequest | undefined {
    return httpClient.requests.find(
        (request) => request.method === 'POST' &&
            new URL(request.url, 'http://localhost').pathname.startsWith('/identity-providers/'),
    );
}

describe('AIdentityProviderOAuth2Form', () => {
    it('should submit a changed name on update', async () => {
        const entity = createEntity();
        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        const nameInput = wrapper.findComponent(ANameInput);

        expect(nameInput.exists()).toBe(true);
        expect(nameInput.props('modelValue')).toEqual('old-name');

        await nameInput.emit('update:modelValue', 'new-name');
        await flushPromises();

        await wrapper.find('form').trigger('submit');
        await flushPromises();

        const request = findUpdateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).toMatchObject({ name: 'new-name' });

        // sub-form states must not leak unrelated entity properties into
        // the payload (a stale `name` copied into the client/endpoint
        // sub-forms previously clobbered the edited one on spread).
        const body = request!.body as Record<string, any>;

        expect(body).not.toHaveProperty('id');
        expect(body).not.toHaveProperty('realm');
        expect(body).not.toHaveProperty('createdAt');
        expect(body).not.toHaveProperty('updatedAt');
    });

    it('should submit with an empty scope (blank optional emitted as null)', async () => {
        const entity = createEntity();

        delete (entity as Partial<OAuth2IdentityProvider>).scope;

        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        await wrapper.find('form').trigger('submit');
        await flushPromises();

        const request = findUpdateRequest(httpClient);

        expect(request).toBeDefined();
        expect((request!.body as Record<string, any>).scope ?? null).toBeNull();
    });

    it('should submit the assurance allow-lists as null while both fields are blank', async () => {
        // the default posture is "trust the provider", and the mounts reject
        // an empty string - so a blank field has to leave as null, never ''
        const entity = createEntity();

        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        await wrapper.find('form').trigger('submit');
        await flushPromises();

        const body = findUpdateRequest(httpClient)!.body as Record<string, any>;

        expect(body.requiredAmr ?? null).toBeNull();
        expect(body.requiredAcr ?? null).toBeNull();
    });

    it('should hydrate and submit the assurance allow-lists', async () => {
        const entity = createEntity();

        (entity as OAuth2IdentityProvider).requiredAmr = 'mfa';

        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        const inputs = wrapper.findAllComponents(VCFormInput);
        const amrInput = inputs.find((input) => input.props('modelValue') === 'mfa');

        expect(amrInput).toBeDefined();

        await amrInput!.emit('update:modelValue', 'mfa hwk');
        await flushPromises();

        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(findUpdateRequest(httpClient)!.body).toMatchObject({ requiredAmr: 'mfa hwk' });
    });

    it('should submit an enabled enrollment with no policy while the entity carries neither key', async () => {
        const entity = createEntity();
        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        await wrapper.find('form').trigger('submit');
        await flushPromises();

        const body = findUpdateRequest(httpClient)!.body as Record<string, any>;

        expect(body.enrollmentEnabled).toBe(true);
        expect(body.enrollmentPolicyId ?? null).toBeNull();
    });

    it('should hydrate the enrollment gate and submit a re-enabled enrollment with its policy', async () => {
        const entity = createEntity();

        (entity as OAuth2IdentityProvider).enrollmentEnabled = false;
        (entity as OAuth2IdentityProvider).enrollmentPolicyId = '1b2c3d4e-5f60-4172-8394-a5b6c7d8e9f0';

        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        // the basic `enabled` switch is on, so the one reading false is the
        // enrollment gate
        const toggles = wrapper.findAllComponents(VCFormSwitch);
        const enrollmentToggle = toggles.find((toggle) => toggle.props('modelValue') === false);

        expect(enrollmentToggle).toBeDefined();

        const picker = wrapper.findComponent({ name: 'AFormPolicyPicker' });

        expect(picker.props('value')).toEqual('1b2c3d4e-5f60-4172-8394-a5b6c7d8e9f0');
        expect(picker.props('query')).toEqual(defineQuery({ filters: { realmId: ['realm-1', null] } }));

        await enrollmentToggle!.emit('update:modelValue', true);
        await flushPromises();

        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(findUpdateRequest(httpClient)!.body).toMatchObject({
            enrollmentEnabled: true,
            enrollmentPolicyId: '1b2c3d4e-5f60-4172-8394-a5b6c7d8e9f0',
        });
    });

    it('should hydrate the scope list and submit a changed scope on update', async () => {
        const entity = createEntity();
        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        // one list input per scope token
        const scopeList = wrapper.findComponent(AFormInputList);

        expect(scopeList.exists()).toBe(true);

        const inputValues = wrapper
            .findAll('input')
            .map((i) => (i.element as HTMLInputElement).value);

        expect(inputValues).toContain('openid');
        expect(inputValues).toContain('profile');

        await scopeList.emit('changed', ['openid', 'profile', 'custom']);
        await flushPromises();

        await wrapper.find('form').trigger('submit');
        await flushPromises();

        const request = findUpdateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).toMatchObject({ scope: 'openid profile custom' });
    });
});

describe('AIdentityProviderBasicFields', () => {
    it('should preserve an unsaved edit across an entity refresh and release it once persisted', async () => {
        const entity = createEntity();
        const { wrapper } = mountComponent(AIdentityProviderBasicFields, entity);

        await flushPromises();

        const nameInput = wrapper.findComponent(ANameInput);
        const inputValues = () => wrapper
            .findAll('input')
            .map((i) => (i.element as HTMLInputElement).value);

        expect(nameInput.props('modelValue')).toEqual('old-name');

        // user edits the name (dirty), but does not submit
        await nameInput.emit('update:modelValue', 'new-name');
        await flushPromises();

        // external refresh: another session changed displayName
        await wrapper.setProps({
            entity: {
                ...entity,
                displayName: 'Renamed',
                updatedAt: '2026-01-03T00:00:00.000Z',
            },
        });
        await flushPromises();

        // the unsaved name edit survives, the clean field syncs
        expect(nameInput.props('modelValue')).toEqual('new-name');
        expect(inputValues()).toContain('Renamed');

        // the entity catches up with the edit (own save persisted it)
        await wrapper.setProps({
            entity: {
                ...entity,
                name: 'new-name',
                displayName: 'Renamed',
                updatedAt: '2026-01-04T00:00:00.000Z',
            },
        });
        await flushPromises();

        expect(nameInput.props('modelValue')).toEqual('new-name');

        // a later refresh now flows again — the edit protection is released
        await wrapper.setProps({
            entity: {
                ...entity,
                name: 'third-name',
                displayName: 'Renamed',
                updatedAt: '2026-01-05T00:00:00.000Z',
            },
        });
        await flushPromises();

        expect(nameInput.props('modelValue')).toEqual('third-name');
    });
});
