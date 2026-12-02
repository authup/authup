/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityProvider } from '@authup/core-kit';
import { IdentityProviderProtocol } from '@authup/core-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import { flushPromises, mount } from '@vue/test-utils';
import vuecs from '@vuecs/core';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import AIdentityProviderLdapForm from '../../../../../src/components/entities/identity-provider/AIdentityProviderLdapForm.vue';
import { install } from '@authup/client-web-kit';
import type { Options } from '@authup/client-web-kit';

const noop = () => undefined;

function createEntity() : IdentityProvider {
    return {
        id: 'f0b1e948-4e69-4b7e-9f0c-1a2b3c4d5e6f',
        name: 'directory',
        displayName: null,
        protocol: IdentityProviderProtocol.LDAP,
        preset: null,
        enabled: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        realmId: 'realm-1',
        url: 'ldap://ldap.example.com',
        user_base_dn: 'ou=users,dc=example,dc=com',
    } as unknown as IdentityProvider;
}

function mountForm(props: Record<string, unknown> = {}, slots: Record<string, string> = {}) {
    const pinia = createPinia();
    const httpClient = createFakeClient({ handlers: {} });

    const options : Options = {
        baseURL: 'http://fake.test',
        httpClient,
        pinia,
        isServer: true,
        cookieGet: noop,
        cookieSet: noop,
        cookieUnset: noop,
    };

    return mount(AIdentityProviderLdapForm, {
        props: { entity: createEntity(), ...props },
        slots,
        global: {
            components: { VCIcon: { render: () => null } },
            stubs: { AFormPolicyPicker: { template: '<div class="policy-picker-stub" />' } },
            plugins: [
                pinia,
                [vuecs, {}],
                [{ install }, options],
            ],
        },
    });
}

/** The rendered order: each built-in section and the submit button by their key, a custom block as `custom`. */
function readOrder(wrapper: ReturnType<typeof mountForm>) : string[] {
    return wrapper.findAll('[data-section], .custom-section')
        .map((el) => el.attributes('data-section') ?? 'custom');
}

describe('AIdentityProviderLdapForm sections', () => {
    it('should render its sections in their default order, then the submit button', async () => {
        const wrapper = mountForm();

        await flushPromises();

        expect(readOrder(wrapper)).toEqual(['general', 'enrollment', 'security', 'connection', 'users', 'groups', 'submit']);
    });

    it('should follow the given order with a custom section', async () => {
        const wrapper = mountForm(
            { sections: ['connection', 'x', 'general', 'submit'] },
            { 'section-x': '<section class="custom-section" />' },
        );

        await flushPromises();

        expect(readOrder(wrapper)).toEqual(['connection', 'custom', 'general', 'submit']);
    });
});
