/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '@authup/access';
import { VCFormSelect, VCFormSelectSearch } from '@vuecs/forms';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import APolicyForm from '../../../../../src/components/entities/policy/APolicyForm.vue';
import AAttributeNamesPolicyForm from '../../../../../src/components/entities/policy/attribute-names/AAttributeNamesPolicyForm.vue';
import { AFormSubmit } from '../../../../../src/components/utility/index.ts';
import { mountKitComponent } from '../../../../utils/index.ts';

const HANDLERS = {
    'POST /policies': () => ({
        data: {
            id: '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e',
            type: BuiltInPolicyType.ATTRIBUTE_NAMES,
            name: 'attribute-names',
            invert: false,
            updatedAt: '2026-01-01T00:00:00.000Z',
        },
        meta: {},
    }),
    'GET /schemas': () => ({
        data: [{
            name: 'user',
            strict: true,
            indexes: null,
            types: { active: { type: 'boolean' }, age: { type: 'integer' } },
            fields: {
                default: ['active', 'age'],
                allowed: null,
                required: null,
            },
        }],
        meta: {},
    }),
};

describe('AAttributeNamesPolicyForm', () => {
    it('should show the stored resource and names, a name the schema does not list included', async () => {
        const { wrapper } = mountKitComponent(AAttributeNamesPolicyForm, {
            entity: {
                type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                resource: 'user',
                names: ['active', 'attributes.team'],
            } as Record<string, unknown>,
        }, HANDLERS);

        await flushPromises();

        expect(wrapper.find('[data-attribute-names-policy-resource] .vc-form-select-value').text()).toEqual('User');

        const names = wrapper.findComponent(VCFormSelectSearch);

        expect(names.props('modelValue')).toEqual(['active', 'attributes.team']);
        expect(names.props('options')).toEqual([
            { value: 'attributes.team', label: 'attributes.team' },
            { value: 'active', label: 'active' },
            { value: 'age', label: 'age' },
        ]);

        wrapper.unmount();
    });

    it('should submit the resource and the names picked from its fields', async () => {
        const { wrapper, httpClient } = mountKitComponent(APolicyForm, { type: BuiltInPolicyType.ATTRIBUTE_NAMES }, HANDLERS);

        await flushPromises();

        const form = wrapper.findComponent(AAttributeNamesPolicyForm);

        form.findComponent(VCFormSelect).vm.$emit('update:modelValue', 'user');
        await flushPromises();

        const names = () => form.findComponent(VCFormSelectSearch);

        expect(names().props('options')).toEqual([
            { value: 'active', label: 'active' },
            { value: 'age', label: 'age' },
        ]);

        names().vm.$emit('update:modelValue', ['active']);
        await flushPromises();

        // Enter without a highlighted option adds the best match the term names
        names().vm.$emit('update:search', 'ag');
        await flushPromises();

        const input = form.find<HTMLInputElement>('input[data-attribute-names-policy-name]');

        input.element.value = 'ag';
        await input.trigger('keydown', { key: 'Enter' });

        expect(input.element.value).toEqual('');

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find((r) => r.method === 'POST' && r.url === 'policies');

        expect(request?.body).toMatchObject({
            type: BuiltInPolicyType.ATTRIBUTE_NAMES,
            resource: 'user',
            names: ['active', 'age'],
        });

        wrapper.unmount();
    });

    it('should submit a field name of two characters', async () => {
        const { wrapper, httpClient } = mountKitComponent(APolicyForm, { type: BuiltInPolicyType.ATTRIBUTE_NAMES }, HANDLERS);

        await flushPromises();

        wrapper.findComponent(AAttributeNamesPolicyForm).findComponent(VCFormSelectSearch).vm.$emit('update:modelValue', ['id']);
        await flushPromises();
        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find((r) => r.method === 'POST' && r.url === 'policies');

        expect(request?.body).toMatchObject({ names: ['id'] });

        wrapper.unmount();
    });

    it('should not submit without a name', async () => {
        const { wrapper, httpClient } = mountKitComponent(APolicyForm, { type: BuiltInPolicyType.ATTRIBUTE_NAMES }, HANDLERS);

        await flushPromises();
        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        expect(httpClient.requests.some((r) => r.method === 'POST' && r.url === 'policies')).toBe(false);

        wrapper.unmount();
    });
});
