/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client } from '@authup/core-kit';
import { defineQuery } from '@rapiq/core';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { FakeClient, FakeHandlerMap, FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises, mount } from '@vue/test-utils';
import { VCButton } from '@vuecs/button';
import vuecs from '@vuecs/core';
import { VCFormRadio, VCFormRadioGroup, install as installForms } from '@vuecs/forms';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { AFormInputList } from '../../../../../src/components/utility/form-input-list/index.ts';
import AClientForm from '../../../../../src/components/entities/client/AClientForm.vue';
import { AFormSubmit } from '../../../../../src/components/utility/index.ts';
import { install } from '@authup/client-web-kit';
import type { Options } from '@authup/client-web-kit';

const noop = () => undefined;

const now = '2026-01-01T00:00:00.000Z';

function createEntity() : Client {
    return {
        id: 'f0b1e948-4e69-4b7e-9f0c-1a2b3c4d5e6f',
        active: true,
        builtIn: false,
        authMethod: 'secret',
        tokenBindingMethod: 'none',
        name: 'my-app',
        displayName: null,
        description: null,
        secret: 'known-secret',
        secretHashed: false,
        secretEncrypted: false,
        redirectUri: 'https://app.example.com/cb',
        postLogoutRedirectUri: null,
        backchannelLogoutUri: null,
        grantTypes: null,
        baseUrl: null,
        accessPolicyId: '9c7a1f4e-0d2b-4a6c-8e1f-3b5d7a9c0e2f',
        accessPolicy: null,
        createdAt: now,
        updatedAt: now,
        pathId: null,
        path: null,
        realmId: 'realm-1',
        realm: {
            id: 'realm-1',
            name: 'master',
            displayName: null,
            description: null,
            builtIn: true,
            createdAt: now,
            updatedAt: now,
        },
    };
}

function mountForm(
    entity?: Client,
    handlers: FakeHandlerMap = {},
    props: Record<string, unknown> = {},
    slots: Record<string, string> = {},
) {
    const pinia = createPinia();
    const httpClient = createFakeClient({
        handlers: {
            'POST /clients/:id': (request: FakeRequest) => ({
                data: {
                    ...entity,
                    ...(request.body as Record<string, any>),
                    updatedAt: '2026-01-02T00:00:00.000Z',
                },
                meta: {},
            }),
            ...handlers,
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

    const wrapper = mount(AClientForm, {
        props: { ...(entity ? { entity } : {}), ...props },
        slots,
        global: {
            components: { VCIcon: { render: () => null } },
            stubs: {
                // pickers are entity collections (network-backed) — stub them,
                // declaring the props so hydration/scoping is assertable.
                AFormPolicyPicker: {
                    name: 'AFormPolicyPicker',
                    props: ['value', 'query'],
                    template: '<div class="policy-picker-stub" />',
                },
                AFormRealmPicker: { template: '<div class="realm-picker-stub" />' },
                ANameInput: {
                    props: ['modelValue', 'disabled'],
                    template: '<input class="name-input-stub" />',
                },
                ASecretInput: {
                    name: 'ASecretInput',
                    props: ['modelValue', 'disabled'],
                    template: '<input class="secret-input-stub" />',
                },
                // @vuecs/forms components resolve globally in the consumer app;
                // stub them here (the kit deliberately does not install forms).
                VCFormGroup: { template: '<div><slot name="label" /><slot /><slot name="hint" /></div>' },
                VCFormInput: {
                    name: 'VCFormInput',
                    props: ['modelValue', 'disabled'],
                    template: '<input />',
                },
                VCFormTextarea: {
                    props: ['modelValue'],
                    template: '<textarea />',
                },
                VCFormSwitch: {
                    name: 'VCFormSwitch',
                    props: ['modelValue', 'label', 'labelContent', 'disabled'],
                    template: '<input type="checkbox" />',
                },
                VCFormSelect: {
                    props: ['modelValue', 'options'],
                    template: '<select />',
                },
                VCFormCheckboxGroup: {
                    name: 'VCFormCheckboxGroup',
                    props: ['modelValue'],
                    template: '<div class="checkbox-group-stub"><slot /></div>',
                },
                VCFormCheckbox: {
                    name: 'VCFormCheckbox',
                    props: ['value', 'label', 'labelContent'],
                    template: '<input type="checkbox" />',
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

function findUpdateRequest(httpClient: FakeClient) : FakeRequest | undefined {
    return httpClient.requests.find(
        (request) => request.method === 'POST' &&
            new URL(request.url, 'http://localhost').pathname.startsWith('/clients/'),
    );
}

/** The rendered order: each built-in section and the submit button by their key, a custom block as `custom`. */
function readOrder(wrapper: ReturnType<typeof mountForm>['wrapper']) : string[] {
    return wrapper.findAll('[data-section], .custom-section')
        .map((el) => el.attributes('data-section') ?? 'custom');
}

describe('AClientForm sections', () => {
    it('should render its sections in their default order, then the submit button', async () => {
        const { wrapper } = mountForm(createEntity());

        await flushPromises();

        expect(readOrder(wrapper)).toEqual(['general', 'authentication', 'urls', 'access', 'submit']);
    });

    it('should follow the given order with a custom section', async () => {
        const { wrapper } = mountForm(
            createEntity(),
            {},
            { sections: ['access', 'x', 'general', 'submit'] },
            { 'section-x': '<section class="custom-section" />' },
        );

        await flushPromises();

        expect(readOrder(wrapper)).toEqual(['access', 'custom', 'general', 'submit']);
    });
});

describe('AClientForm access policy', () => {
    it('renders the access-policy picker hydrated from the entity and realm-scoped (incl. global)', async () => {
        const entity = createEntity();
        const { wrapper } = mountForm(entity);

        await flushPromises();

        const picker = wrapper.findComponent({ name: 'AFormPolicyPicker' });

        expect(picker.exists()).toBe(true);
        expect(picker.props('value')).toEqual(entity.accessPolicyId);
        expect(picker.props('query')).toEqual(defineQuery({ filters: { realmId: ['realm-1', null] } }));
    });

    it('submits a changed accessPolicyId on update', async () => {
        const entity = createEntity();
        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        const picker = wrapper.findComponent({ name: 'AFormPolicyPicker' });

        await picker.emit('change', ['1b2c3d4e-5f60-4172-8394-a5b6c7d8e9f0']);
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = findUpdateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).toMatchObject({ accessPolicyId: '1b2c3d4e-5f60-4172-8394-a5b6c7d8e9f0' });
    });

    it('submits null when the picker selection is cleared', async () => {
        const entity = createEntity();
        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        const picker = wrapper.findComponent({ name: 'AFormPolicyPicker' });

        await picker.emit('change', []);
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = findUpdateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).toHaveProperty('accessPolicyId', null);
    });
});

// Both url lists are initialised to `''` like every other optional string on
// this form, and `submit()` posts the raw form state. What makes that safe is
// the transport: `ClientAPI.create/update/put` run the payload through
// `nullifyEmptyObjectProperties`, so `''` reaches the server as `null`. That
// matters because the server validator applies `z.url()` per comma-separated
// segment and rejects `''` outright (`''.split(',')` -> `['']`). Pinned here
// because the `''` initialiser reads unsafe without knowing about the nullify
// step, and dropping that step would 400 every client created without a
// redirect uri.
describe('AClientForm untouched url lists', () => {
    it('submits null for both url lists when neither is touched', async () => {
        const pinia = createPinia();
        const httpClient = createFakeClient({
            handlers: {
                'POST /clients': (request: FakeRequest) => ({
                    data: { ...(request.body as Record<string, any>), id: 'new-id' },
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

        const wrapper = mount(AClientForm, {
            global: {
                components: { VCIcon: { render: () => null } },
                stubs: {
                    AFormPolicyPicker: { template: '<div />' },
                    AFormRealmPicker: { template: '<div />' },
                    ANameInput: { props: ['modelValue', 'disabled'], template: '<input />' },
                    ASecretInput: { props: ['modelValue', 'disabled'], template: '<input />' },
                    VCFormGroup: { template: '<div><slot /></div>' },
                    VCFormInput: { props: ['modelValue', 'disabled'], template: '<input />' },
                    VCFormTextarea: { props: ['modelValue'], template: '<textarea />' },
                    VCFormSwitch: { props: ['modelValue', 'label', 'labelContent'], template: '<input type="checkbox" />' },
                    VCFormSelect: { props: ['modelValue', 'options'], template: '<select />' },
                    VCFormCheckboxGroup: {
                        name: 'VCFormCheckboxGroup',
                        props: ['modelValue'],
                        template: '<div><slot /></div>',
                    },
                    VCFormCheckbox: {
                        name: 'VCFormCheckbox',
                        props: ['value', 'label', 'labelContent'],
                        template: '<input type="checkbox" />',
                    },
                },
                plugins: [pinia, [vuecs, {}], [{ install }, options]],
            },
        });

        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find(
            (candidate) => candidate.method === 'POST' &&
                new URL(candidate.url, 'http://localhost').pathname === '/clients',
        );

        expect(request).toBeDefined();
        expect(request!.body).toHaveProperty('redirectUri', null);
        expect(request!.body).toHaveProperty('postLogoutRedirectUri', null);
    });
});

describe('AClientForm post-logout redirect uris', () => {
    // The list is keyed by label, so target it by index: redirect URIs first,
    // post-logout second.
    const findList = (wrapper: ReturnType<typeof mountForm>['wrapper']) => wrapper
        .findAllComponents(AFormInputList)[1]!;

    it('hydrates from the comma-separated column, independently of redirectUri', async () => {
        const entity = createEntity();

        entity.postLogoutRedirectUri = 'https://app.example.com/bye,https://alt.example.com/**';

        const { wrapper } = mountForm(entity);

        await flushPromises();

        expect(findList(wrapper).props('names')).toEqual([
            'https://app.example.com/bye',
            'https://alt.example.com/**',
        ]);
        // the login redirect list must not pick the post-logout value up
        expect(wrapper.findAllComponents(AFormInputList)[0]!.props('names'))
            .toEqual(['https://app.example.com/cb']);
    });

    // An empty redirect URI cannot be stored, so an empty segment is no row.
    it('reads no empty row from an empty segment of the column', async () => {
        const entity = createEntity();

        entity.redirectUri = 'https://app.example.com/cb,,https://alt.example.com/cb';
        entity.postLogoutRedirectUri = 'https://app.example.com/bye,';

        const { wrapper } = mountForm(entity);

        await flushPromises();

        expect(wrapper.findAllComponents(AFormInputList)[0]!.props('names'))
            .toEqual(['https://app.example.com/cb', 'https://alt.example.com/cb']);
        expect(findList(wrapper).props('names')).toEqual(['https://app.example.com/bye']);
    });

    it('submits the patterns comma-joined', async () => {
        const { wrapper, httpClient } = mountForm(createEntity());

        await flushPromises();

        await findList(wrapper).emit('changed', [
            'https://app.example.com/bye',
            'https://alt.example.com/**',
        ]);
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = findUpdateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).toMatchObject({ postLogoutRedirectUri: 'https://app.example.com/bye,https://alt.example.com/**' });
    });

    it('submits null when every pattern is removed', async () => {
        const entity = createEntity();

        entity.postLogoutRedirectUri = 'https://app.example.com/bye';

        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        await findList(wrapper).emit('changed', []);
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = findUpdateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).toHaveProperty('postLogoutRedirectUri', null);
    });
});

// A checked box has to actually show a checkmark. It once did not: the glyph
// lived only in `@vuecs/forms`' base stylesheet, which the tailwind theme stack
// does not load, so a checked box rendered as a solid square (tada5hi/vuecs#1694,
// fixed in @vuecs/forms 5.4.0 by moving the glyph into the component). The glyph
// now comes from the component itself, and this guards that it stays visible.
describe('AClientForm checkbox indicator', () => {
    it('renders a glyph in the checked box and nothing in the unchecked ones', async () => {
        const entity = createEntity();

        entity.grantTypes = 'authorization_code';

        const pinia = createPinia();
        const options : Options = {
            baseURL: 'http://fake.test',
            httpClient: createFakeClient({ handlers: {} }),
            pinia,
            isServer: true,
            cookieGet: noop,
            cookieSet: noop,
            cookieUnset: noop,
        };

        const wrapper = mount(AClientForm, {
            props: { entity },
            global: {
                stubs: {
                    AFormPolicyPicker: { template: '<div />' },
                    AFormRealmPicker: { template: '<div />' },
                },
                plugins: [
                    pinia,
                    [vuecs, {}],
                    { install: installForms },
                    [{ install }, options],
                ],
            },
        });

        await flushPromises();

        const boxes = wrapper.findAll('[role="checkbox"]');
        const checked = boxes.filter((box) => box.attributes('data-state') === 'checked');
        const unchecked = boxes.filter((box) => box.attributes('data-state') === 'unchecked');

        expect(checked).toHaveLength(1);
        expect(unchecked.length).toBeGreaterThan(0);

        // a real drawn glyph, not just an empty indicator element
        expect(checked[0]!.element.innerHTML).toContain('<svg');
        expect(checked[0]!.element.innerHTML).toContain('<path');

        for (const box of unchecked) {
            expect(box.element.innerHTML).not.toContain('<svg');
        }
    });
});

describe('AClientForm grant types', () => {
    const findGroup = (wrapper: ReturnType<typeof mountForm>['wrapper']) => wrapper
        .findComponent({ name: 'VCFormCheckboxGroup' });

    it('offers every supported grant type as an option', async () => {
        const { wrapper } = mountForm(createEntity());

        await flushPromises();

        const values = wrapper
            .findAllComponents({ name: 'VCFormCheckbox' })
            .map((checkbox) => checkbox.props('value'));

        expect(values).toEqual([
            'authorization_code',
            'client_credentials',
            'urn:ietf:params:oauth:grant-type:device_code',
            'password',
            'refresh_token',
            'urn:ietf:params:oauth:grant-type:token-exchange',
        ]);
    });

    it('labels the URN grant types instead of rendering the URN', async () => {
        const { wrapper } = mountForm(createEntity());

        await flushPromises();

        const labels = wrapper
            .findAllComponents({ name: 'VCFormCheckbox' })
            .map((checkbox) => checkbox.props('labelContent'));

        expect(labels).toContain('Device authorization');
        expect(labels).toContain('Token exchange');
        expect(labels.filter((label) => String(label).startsWith('urn:'))).toEqual([]);
    });

    it('hydrates the selection from the delimited column', async () => {
        const entity = createEntity();

        entity.grantTypes = 'authorization_code refresh_token';

        const { wrapper } = mountForm(entity);

        await flushPromises();

        expect(findGroup(wrapper).props('modelValue')).toEqual([
            'authorization_code',
            'refresh_token',
        ]);
    });

    it('keeps an unknown grant type as a checked option instead of stripping it', async () => {
        const entity = createEntity();

        entity.grantTypes = 'authorization_code,urn:example:grant';

        const { wrapper } = mountForm(entity);

        await flushPromises();

        expect(findGroup(wrapper).props('modelValue')).toContain('urn:example:grant');
        expect(
            wrapper
                .findAllComponents({ name: 'VCFormCheckbox' })
                .map((checkbox) => checkbox.props('value')),
        ).toContain('urn:example:grant');
    });

    it('submits the selection as a space-delimited allowlist', async () => {
        const { wrapper, httpClient } = mountForm(createEntity());

        await flushPromises();

        await findGroup(wrapper).emit('update:modelValue', ['authorization_code', 'refresh_token']);
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = findUpdateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).toMatchObject({ grantTypes: 'authorization_code refresh_token' });
    });

    // An empty column means allow-all server-side, so clearing the selection
    // must send null — an empty string would also fail the validator's min(3).
    it('submits null when the selection is cleared', async () => {
        const entity = createEntity();

        entity.grantTypes = 'authorization_code';

        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        await findGroup(wrapper).emit('update:modelValue', []);
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = findUpdateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).toHaveProperty('grantTypes', null);
    });
});

// Both are plain text inputs bound like `displayName`: the entity value
// hydrates the input, a typed value is submitted as is, and a cleared input
// reaches the server as null (the kit's validup treats `''` as missing and
// the transport nullifies it).
describe('AClientForm home and back-channel logout urls', () => {
    const findInput = (wrapper: ReturnType<typeof mountForm>['wrapper'], value: string) => wrapper
        .findAllComponents({ name: 'VCFormInput' })
        .find((input) => input.props('modelValue') === value);

    it.each([
        ['baseUrl', 'https://app.example.com', 'https://app.example.com/home'],
        ['backchannelLogoutUri', 'https://app.example.com/logout', 'https://app.example.com/backchannel'],
    ] as const)('hydrates %s from the entity and submits the typed value', async (key, initial, next) => {
        const entity = createEntity();

        entity[key] = initial;

        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        const input = findInput(wrapper, initial);

        expect(input).toBeDefined();

        await input!.emit('update:modelValue', next);
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = findUpdateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).toMatchObject({ [key]: next });
    });

    it.each([
        ['baseUrl', 'https://app.example.com'],
        ['backchannelLogoutUri', 'https://app.example.com/logout'],
    ] as const)('submits null for %s when the input is cleared', async (key, initial) => {
        const entity = createEntity();

        entity[key] = initial;

        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        const input = findInput(wrapper, initial);

        expect(input).toBeDefined();

        await input!.emit('update:modelValue', '');
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = findUpdateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).toHaveProperty(key, null);
    });
});

// The storage mode is fixed at creation and only ever changed together with
// a new secret, through `POST /clients/:id/secret`. So the edit form drops
// the hashed switch, keeps the inline secret input for a plain client alone
// (the one mode an update may still write), and offers the rotation dialog
// to every secret-authenticating client. The dialog posts the typed secret
// (or none, so the server generates one) plus the mode, and renders the
// returned plaintext once.
describe('AClientForm secret rotation', () => {
    const BCRYPT = '$2b$10$C6UzMDM.H6dfI/f/IKcEeO7lB7l5iUj6uV2m2nHvL7v4l7f3Zo4Km';

    function createHashedEntity() : Client {
        const entity = createEntity();

        entity.secret = BCRYPT;
        entity.secretHashed = true;

        return entity;
    }

    const findSwitches = (wrapper: ReturnType<typeof mountForm>['wrapper']) => wrapper
        .findAllComponents({ name: 'VCFormSwitch' });
    const findRotate = (wrapper: ReturnType<typeof mountForm>['wrapper']) => wrapper
        .findComponent({ name: 'AClientSecretRotate' });
    const findRotateRequest = (httpClient: FakeClient, id: string) => httpClient.requests.find(
        (request) => request.method === 'POST' &&
            new URL(request.url, 'http://localhost').pathname === `/clients/${id}/secret`,
    );

    // The dialog body is portaled to `document.body`, so it is reached
    // through the component tree rather than the wrapper's own DOM.
    async function openDialog(wrapper: ReturnType<typeof mountForm>['wrapper']) {
        const rotate = findRotate(wrapper);

        await rotate.findComponent(VCButton).trigger('click');
        await flushPromises();

        return rotate;
    }

    async function submitDialog(rotate: ReturnType<typeof findRotate>) {
        const submit = rotate
            .findAllComponents(VCButton)
            .find((button) => button.props('type') === 'submit');

        expect(submit).toBeDefined();

        await submit!.trigger('click');
        await flushPromises();
    }

    it('keeps the hashed switch and the inline secret input on create', async () => {
        const { wrapper } = mountForm();

        await flushPromises();

        expect(findSwitches(wrapper)).toHaveLength(2);
        expect(wrapper.find('.secret-input-stub').exists()).toBe(true);
        expect(findRotate(wrapper).exists()).toBe(false);
    });

    it('renders the rotate button and no secret input for a hashed client', async () => {
        const { wrapper } = mountForm(createHashedEntity());

        await flushPromises();

        expect(findSwitches(wrapper)).toHaveLength(1);
        expect(wrapper.find('.secret-input-stub').exists()).toBe(false);
        expect(findRotate(wrapper).exists()).toBe(true);
    });

    it('renders the secret input and the rotate button for a plain client', async () => {
        const { wrapper } = mountForm(createEntity());

        await flushPromises();

        expect(findSwitches(wrapper)).toHaveLength(1);
        expect(wrapper.find('.secret-input-stub').exists()).toBe(true);
        expect(findRotate(wrapper).exists()).toBe(true);
    });

    it('sends neither the mode nor an unchanged secret on update', async () => {
        const { wrapper, httpClient } = mountForm(createEntity());

        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = findUpdateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).not.toHaveProperty('secretHashed');
        expect(request!.body).not.toHaveProperty('secret');
    });

    it('sends no secret and offers rotation when the secret is withheld from the reader', async () => {
        const entity = createEntity();

        Reflect.deleteProperty(entity, 'secret');

        const { wrapper, httpClient } = mountForm(entity);

        await flushPromises();

        expect(findRotate(wrapper).exists()).toBe(true);

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        expect(findUpdateRequest(httpClient)!.body).not.toHaveProperty('secret');
    });

    it('sends the changed secret of a plain client on update', async () => {
        const { wrapper, httpClient } = mountForm(createEntity());

        await flushPromises();

        await wrapper.findComponent({ name: 'ASecretInput' }).emit('update:modelValue', 'next-secret');
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = findUpdateRequest(httpClient);

        expect(request).toBeDefined();
        expect(request!.body).toMatchObject({ secret: 'next-secret' });
        expect(request!.body).not.toHaveProperty('secretHashed');
    });

    it('posts the typed secret and the mode, then shows the returned secret once', async () => {
        const entity = createHashedEntity();
        const { wrapper, httpClient } = mountForm(entity, {
            'POST /clients/:id/secret': () => ({
                data: { ...entity, updatedAt: '2026-01-02T00:00:00.000Z' },
                meta: { secret: 'rotated-plaintext-one' },
            }),
        });

        await flushPromises();

        const rotate = await openDialog(wrapper);

        await rotate.findComponent({ name: 'ASecretInput' }).emit('update:modelValue', 'typed-secret');
        await flushPromises();

        await submitDialog(rotate);

        const request = findRotateRequest(httpClient, entity.id);

        expect(request).toBeDefined();
        expect(request!.body).toEqual({ secret: 'typed-secret', mode: 'hashed' });

        // the show-once panel replaces the form and the parent is told
        expect(rotate.findComponent({ name: 'ASecretInput' }).exists()).toBe(false);
        expect(document.body.textContent).toContain('rotated-plaintext-one');
        expect(wrapper.emitted('updated')).toHaveLength(1);
        expect(wrapper.emitted('updated')![0]![0].id).toEqual(entity.id);

        wrapper.unmount();
    });

    it('posts only the current mode when the secret is left blank', async () => {
        const entity = createEntity();
        const { wrapper, httpClient } = mountForm(entity, {
            'POST /clients/:id/secret': () => ({
                data: {
                    ...entity,
                    secret: 'rotated-plaintext-two',
                    updatedAt: '2026-01-02T00:00:00.000Z',
                },
                meta: { secret: 'rotated-plaintext-two' },
            }),
        });

        await flushPromises();

        const rotate = await openDialog(wrapper);

        await submitDialog(rotate);

        const request = findRotateRequest(httpClient, entity.id);

        expect(request).toBeDefined();
        expect(request!.body).toEqual({ mode: 'plain' });
        expect(document.body.textContent).toContain('rotated-plaintext-two');

        wrapper.unmount();
    });

    it('offers the plain, hashed and encrypted storage modes', async () => {
        const { wrapper } = mountForm(createHashedEntity());

        await flushPromises();

        const rotate = await openDialog(wrapper);
        const radios = rotate.findAllComponents(VCFormRadio);

        expect(radios.map((radio) => radio.props('value'))).toEqual(['plain', 'hashed', 'encrypted']);

        const descriptions = radios.map((radio) => {
            const id = radio.find('[role="radio"]').attributes('aria-describedby');

            return document.getElementById(id!)?.textContent;
        });

        expect(descriptions[0]).toContain('stored as it is');
        expect(descriptions[1]).toContain('Only a hash is stored');
        expect(descriptions[2]).toContain('encryption key');

        wrapper.unmount();
    });

    // A legacy row carries `secretEncrypted` although the flag never encrypted
    // anything. The dialog now offers that mode, so an untouched submit turns
    // the row into a real encrypted secret rather than falling back to plain.
    it('rotates a legacy secretEncrypted client into an encrypted secret by default', async () => {
        const entity = createEntity();

        entity.secretEncrypted = true;

        const { wrapper, httpClient } = mountForm(entity, {
            'POST /clients/:id/secret': () => ({
                data: {
                    ...entity,
                    secret: null,
                    updatedAt: '2026-01-02T00:00:00.000Z',
                },
                meta: { secret: 'rotated-plaintext-three' },
            }),
        });

        await flushPromises();

        const rotate = await openDialog(wrapper);

        expect(rotate.findComponent(VCFormRadioGroup).props('modelValue')).toEqual('encrypted');

        await submitDialog(rotate);

        const request = findRotateRequest(httpClient, entity.id);

        expect(request).toBeDefined();
        expect(request!.body).toEqual({ mode: 'encrypted' });

        wrapper.unmount();
    });
});
