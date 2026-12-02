/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { VueWrapper } from '@vue/test-utils';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
} from 'vitest';
import type { Component } from 'vue';
import AIdentityProviderLdapConnectionFields from '../../../../src/components/entities/identity-provider/AIdentityProviderLdapConnectionFields.vue';
import AKeyForm from '../../../../src/components/entities/key/AKeyForm.vue';
import { mountKitComponent } from '../../../utils/index.ts';

const mounted : VueWrapper[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }
});

async function mountField(component: Component, props: Record<string, unknown>) {
    const { wrapper } = mountKitComponent(component, props, {
        '*': () => ({
            data: [],
            meta: {
                total: 0,
                limit: 10,
                offset: 0,
            },
        }),
    }, {}, { stubs: { VCIcon: true } });

    mounted.push(wrapper);

    await flushPromises();

    return wrapper;
}

async function commit(wrapper: VueWrapper, text: string) {
    const input = wrapper.find('input[role="spinbutton"]');

    await input.setValue(text);
    await input.trigger('blur');
    await flushPromises();

    return input;
}

describe.each<[string, Component, Record<string, unknown>, number]>([
    ['LDAP connection timeout', AIdentityProviderLdapConnectionFields, {
        entity: {
            id: 'f0b1e948-4e69-4b7e-9f0c-1a2b3c4d5e6f',
            url: 'ldap://ldap.example.com',
            timeout: 5000,
            updatedAt: '2026-01-01T00:00:00.000Z',
        },
    }, 5000],
    ['key priority', AKeyForm, {
        entity: {
            id: '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e',
            name: 'alpha',
            type: 'rsa',
            usage: 'sig',
            priority: 5,
            realmId: '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11',
            updatedAt: '2026-01-01T00:00:00.000Z',
        },
    }, 5],
])('%s', (_name, component, props, initial) => {
    it('should show the stored value as a whole number without grouping', async () => {
        const wrapper = await mountField(component, props);
        const input = wrapper.find('input[role="spinbutton"]');

        expect((input.element as HTMLInputElement).value).toEqual(`${initial}`);
    });

    it('should keep the previous value when the text cannot be parsed', async () => {
        const wrapper = await mountField(component, props);
        const input = await commit(wrapper, 'abc');

        expect((input.element as HTMLInputElement).value).toEqual(`${initial}`);
        expect(input.attributes('aria-valuenow')).toEqual(`${initial}`);
    });

    it('should store 0 when the field is cleared', async () => {
        const wrapper = await mountField(component, props);
        const input = await commit(wrapper, '');

        expect(input.attributes('aria-valuenow')).toEqual('0');
    });

    it('should round a fractional value to a whole number', async () => {
        const wrapper = await mountField(component, props);
        const input = await commit(wrapper, '7.6');

        expect(input.attributes('aria-valuenow')).toEqual('8');
    });

    it('should clamp a negative value to 0', async () => {
        const wrapper = await mountField(component, props);
        const input = await commit(wrapper, '-3');

        expect(input.attributes('aria-valuenow')).toEqual('0');
    });
});
