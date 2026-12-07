/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { User } from '@authup/core-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { FakeClient, FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises, mount } from '@vue/test-utils';
import vuecs from '@vuecs/core';
import { VCFormSelect } from '@vuecs/forms';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import AUserForm from '../../../../../src/components/entities/user/AUserForm.vue';
import { AFormPathPicker } from '../../../../../src/components/entities/path/index.ts';
import { AAttributesEditor, AFormSubmit } from '../../../../../src/components/utility/index.ts';
import { install } from '@authup/client-web-kit';
import type { Options } from '@authup/client-web-kit';

const noop = () => undefined;

const now = '2026-01-01T00:00:00.000Z';

function createEntity() : User {
    return {
        id: 'c1d2e3f4-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
        name: 'jane',
        nameLocked: false,
        firstName: null,
        lastName: null,
        displayName: 'Jane',
        email: 'jane@example.com',
        emailVerified: true,
        password: null,
        avatar: null,
        cover: null,
        resetHash: null,
        resetAt: null,
        resetExpires: null,
        status: null,
        statusMessage: null,
        active: true,
        activateHash: null,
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
    entity: User | undefined,
    canManage: boolean,
    slots: Record<string, string> = {},
    props: Record<string, unknown> = {},
) {
    const pinia = createPinia();
    const httpClient = createFakeClient({
        handlers: {
            'GET /paths': () => ({
                data: [],
                meta: {
                    total: 0,
                    limit: 10,
                    offset: 0,
                },
            }),
            'POST /users/:id': (request: FakeRequest) => ({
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

    const wrapper = mount(AUserForm, {
        props: {
            entity,
            canManage,
            ...props,
        },
        slots,
        global: {
            components: { VCIcon: { render: () => null } },
            stubs: {
                // the realm picker is an entity collection (network-backed)
                ARealms: { template: '<div class="realms-stub" />' },
                AToggleButton: { template: '<div />' },
                ANameInput: {
                    props: ['modelValue', 'disabled'],
                    template: '<input class="name-input-stub" />',
                },
                // @vuecs/forms components resolve globally in the consumer app;
                // stub them here (the kit deliberately does not install forms).
                VCFormGroup: { template: '<div><slot name="label" /><slot /></div>' },
                VCFormInput: {
                    props: ['modelValue', 'disabled'],
                    template: '<input />',
                },
                VCFormSwitch: {
                    props: ['modelValue', 'label'],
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
            new URL(request.url, 'http://localhost').pathname.startsWith('/users/'),
    );
}

function findPathRequests(httpClient: FakeClient) : FakeRequest[] {
    return httpClient.requests.filter(
        (request) => request.method === 'GET' &&
            new URL(request.url, 'http://localhost').pathname === '/paths',
    );
}

async function submit(entity: User, canManage: boolean) {
    const { wrapper, httpClient } = mountForm(entity, canManage);

    await flushPromises();

    await wrapper.findComponent(AFormSubmit).emit('submit');
    await flushPromises();

    const request = findUpdateRequest(httpClient);

    expect(request).toBeDefined();

    return request!.body as Record<string, any>;
}

// The admin-only keys are gated on the payload, not only in the template: a
// self-edit is evaluated against `system.user-names-self-manage`, an inverted
// ATTRIBUTE_NAMES policy that denies on key PRESENCE rather than on a changed
// value, so posting them at their unchanged values rejected every account
// console profile save.
describe('AUserForm admin-only fields', () => {
    it('omits them from the payload when the actor can not manage the user', async () => {
        const body = await submit(createEntity(), false);

        expect(body).not.toHaveProperty('active');
        expect(body).not.toHaveProperty('nameLocked');
        expect(body).not.toHaveProperty('emailVerified');
        // the folder is admin owned as well, and the key has to be ABSENT
        // rather than null for the same denies-on-presence reason
        expect(body).not.toHaveProperty('pathId');

        // the self-editable fields still ride along
        expect(body).toMatchObject({
            name: 'jane',
            displayName: 'Jane',
            email: 'jane@example.com',
        });
    });

    it('submits them when the actor can manage the user', async () => {
        const body = await submit(createEntity(), true);

        expect(body).toHaveProperty('active', true);
        expect(body).toHaveProperty('nameLocked', false);
        expect(body).toHaveProperty('emailVerified', true);
        expect(body).toHaveProperty('pathId', null);
    });
});

// There are no global folders, so a picker with no realm resolved would ask
// for `realmId = ''` against a uuid column. An add form before the realm
// picker was used is exactly that state, and it renders no folder picker.
describe('AUserForm folder picker', () => {
    it('renders it for the realm of the user it edits', async () => {
        const { wrapper, httpClient } = mountForm(createEntity(), true);

        await flushPromises();

        expect(wrapper.findComponent(AFormPathPicker).exists()).toBe(true);

        const requests = findPathRequests(httpClient);

        expect(requests.length).toBeGreaterThan(0);
        expect(decodeURIComponent(requests[0]!.url)).toContain('in(realmId,\'realm-1\')');

        wrapper.unmount();
    });

    it('does not render or load it before a realm is known', async () => {
        const { wrapper, httpClient } = mountForm(undefined, true);

        await flushPromises();

        expect(wrapper.findComponent(AFormPathPicker).exists()).toBe(false);
        expect(findPathRequests(httpClient)).toHaveLength(0);

        wrapper.unmount();
    });
});

describe('AUserForm status', () => {
    it('lists each status switch as a row with what it does', async () => {
        const { wrapper } = mountForm(createEntity(), true);

        await flushPromises();

        const rows = wrapper.findAll('[data-user-status]');

        expect(rows.map((row) => row.attributes('data-user-status'))).toEqual(['active', 'nameLocked', 'emailVerified']);
        expect(rows[0]!.text()).toContain('Active');
        expect(rows[0]!.text()).toContain('cannot sign in');
        expect(rows[1]!.text()).toContain('Name locked');
        expect(rows[2]!.text()).toContain('Email verified');
    });
});

/** The rendered order: each built-in section and the submit button by their key, a custom block as `custom`. */
function readOrder(wrapper: ReturnType<typeof mountForm>['wrapper']) : string[] {
    return wrapper.findAll('[data-section], .custom-section')
        .map((el) => el.attributes('data-section') ?? 'custom');
}

describe('AUserForm sections', () => {
    it('should render General, Preferences, Status and Attributes, then the submit button', async () => {
        const { wrapper } = mountForm(createEntity(), true);

        await flushPromises();

        expect(readOrder(wrapper)).toEqual(['general', 'preferences', 'status', 'attributes', 'submit']);
    });

    it('should follow the given order, place a custom section after the button, and hide what it omits', async () => {
        const { wrapper } = mountForm(
            createEntity(),
            true,
            { 'section-password': '<section class="custom-section" />' },
            { sections: ['general', 'submit', 'password'] },
        );

        await flushPromises();

        expect(readOrder(wrapper)).toEqual(['general', 'submit', 'custom']);
    });

    it('should keep Status hidden from a viewer who can not manage the user, whatever the order', async () => {
        const { wrapper } = mountForm(createEntity(), false, {}, { sections: ['general', 'status', 'submit'] });

        await flushPromises();

        expect(readOrder(wrapper)).toEqual(['general', 'submit']);
    });

    it('should replace a built-in section\'s content and hand it the fields', async () => {
        const { wrapper } = mountForm(createEntity(), true, { 'section-general': '<span class="custom-general">{{ params.fields.name ? "bound" : "unbound" }}</span>' });

        await flushPromises();

        const general = wrapper.find('[data-section="general"]');

        expect(general.find('.custom-general').text()).toEqual('bound');
        expect(general.find('.name-input-stub').exists()).toBe(false);
    });
});

function readOptionValues(select: ReturnType<typeof findPreferenceSelects>[number] | undefined) : unknown[] {
    return (select?.props('options') ?? []).map((option) => ('value' in option ? option.value : undefined));
}

function findPreferenceSelects(wrapper: ReturnType<typeof mountForm>['wrapper']) {
    return wrapper.findAllComponents(VCFormSelect)
        .filter((select) => !!select.element.closest('[data-section="preferences"]'));
}

describe('AUserForm preferences', () => {
    it('should show the stored locale and color mode, and Default for none', async () => {
        const { wrapper } = mountForm({
            ...createEntity(),
            locale: 'de',
            colorMode: null,
        }, true);

        await flushPromises();

        const selects = findPreferenceSelects(wrapper);

        expect(selects.map((select) => select.props('modelValue'))).toEqual(['de', 'default']);
        expect(readOptionValues(selects[0])).toEqual(['default', 'en', 'de', 'fr', 'es']);
        expect(readOptionValues(selects[1])).toEqual(['default', 'light', 'dark', 'system']);
    });

    it('should keep a stored locale it has no catalog for as an option', async () => {
        const { wrapper } = mountForm({ ...createEntity(), locale: 'pt-BR' }, true);

        await flushPromises();

        const [locale] = findPreferenceSelects(wrapper);

        expect(locale!.props('modelValue')).toEqual('pt-BR');
        expect(readOptionValues(locale)).toContain('pt-BR');
    });

    it.each([true, false])('should submit the chosen values and null for Default (canManage: %s)', async (canManage) => {
        const { wrapper, httpClient } = mountForm({
            ...createEntity(),
            locale: 'de',
            colorMode: null,
        }, canManage);

        await flushPromises();

        const [locale, colorMode] = findPreferenceSelects(wrapper);

        await locale!.vm.$emit('update:modelValue', 'default');
        await colorMode!.vm.$emit('update:modelValue', 'dark');
        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        expect(findUpdateRequest(httpClient)?.body).toMatchObject({
            locale: null,
            colorMode: 'dark',
        });
    });

    it('should keep the saved preference when the saved record is fed back', async () => {
        const entity = {
            ...createEntity(),
            locale: 'de',
            colorMode: null,
        };
        const { wrapper, httpClient } = mountForm(entity, true);

        await flushPromises();

        const [locale, colorMode] = findPreferenceSelects(wrapper);

        await locale!.vm.$emit('update:modelValue', 'fr');
        await colorMode!.vm.$emit('update:modelValue', 'dark');
        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        await wrapper.setProps({
            entity: {
                ...entity,
                locale: 'fr',
                colorMode: 'dark',
                updatedAt: '2026-01-02T00:00:00.000Z',
            },
        });
        await flushPromises();

        expect(findPreferenceSelects(wrapper).map((select) => select.props('modelValue'))).toEqual(['fr', 'dark']);

        httpClient.requests.length = 0;
        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        expect(findUpdateRequest(httpClient)?.body).toMatchObject({ locale: 'fr', colorMode: 'dark' });
    });

    it('should show Default again when a refreshed record has no preference', async () => {
        const entity = {
            ...createEntity(),
            locale: 'de',
            colorMode: 'dark' as const,
        };
        const { wrapper } = mountForm(entity, true);

        await flushPromises();

        const refreshed : User = { ...entity, updatedAt: '2026-01-03T00:00:00.000Z' };

        delete refreshed.locale;
        delete refreshed.colorMode;

        await wrapper.setProps({ entity: refreshed });
        await flushPromises();

        expect(findPreferenceSelects(wrapper).map((select) => select.props('modelValue'))).toEqual(['default', 'default']);
    });
});

describe('AUserForm attributes', () => {
    it('should hand the editor the stored attributes and submit its patch', async () => {
        const { wrapper, httpClient } = mountForm({ ...createEntity(), attributes: { team: 'blue', level: 3 } }, true);

        await flushPromises();

        const editor = wrapper.findComponent(AAttributesEditor);

        expect(editor.props('value')).toEqual({ team: 'blue', level: 3 });

        await editor.vm.$emit('change', { patch: { team: null, level: 4 }, valid: true });
        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        expect(findUpdateRequest(httpClient)?.body).toMatchObject({ attributes: { team: null, level: 4 } });
    });

    it('should not send attributes the editor left unchanged', async () => {
        const body = await submit({ ...createEntity(), attributes: { team: 'blue' } }, true);

        expect(body).not.toHaveProperty('attributes');
    });

    it('should block the submit while the editor is invalid', async () => {
        const { wrapper, httpClient } = mountForm(createEntity(), true);

        await flushPromises();

        await wrapper.findComponent(AAttributesEditor).vm.$emit('change', { patch: {}, valid: false });
        await flushPromises();

        expect(wrapper.findComponent(AFormSubmit).props('isInvalid')).toBe(true);

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        expect(findUpdateRequest(httpClient)).toBeUndefined();
    });

    it('should not offer the editor to a viewer who can not manage the user', async () => {
        const { wrapper } = mountForm({ ...createEntity(), attributes: { team: 'blue' } }, false);

        await flushPromises();

        expect(wrapper.findComponent(AAttributesEditor).exists()).toBe(false);
    });
});
