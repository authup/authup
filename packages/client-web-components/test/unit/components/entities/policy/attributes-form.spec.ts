/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '@authup/access';
import { VCFormSelect } from '@vuecs/forms';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import APolicyForm from '../../../../../src/components/entities/policy/APolicyForm.vue';
import AAttributesPolicyForm from '../../../../../src/components/entities/policy/attributes/AAttributesPolicyForm.vue';
import { AFormSubmit } from '../../../../../src/components/utility/index.ts';
import { mountKitComponent } from '../../../../utils/index.ts';

const HANDLERS = {
    'POST /policies': () => ({
        data: {
            id: '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e',
            type: BuiltInPolicyType.ATTRIBUTES,
            name: 'attributes',
            invert: false,
            updatedAt: '2026-01-01T00:00:00.000Z',
        },
        meta: {},
    }),
};

describe('AAttributesPolicyForm', () => {
    it('should submit the resource and the query as an object', async () => {
        const { wrapper, httpClient } = mountKitComponent(APolicyForm, { type: BuiltInPolicyType.ATTRIBUTES }, HANDLERS);

        await flushPromises();

        const form = wrapper.findComponent(AAttributesPolicyForm);

        form.findComponent(VCFormSelect).vm.$emit('update:modelValue', 'user');
        await form.find('[data-attributes-policy-query] textarea').setValue('{ "name": "admin" }');
        await flushPromises();
        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find((r) => r.method === 'POST' && r.url === 'policies');

        expect(request?.body).toMatchObject({
            type: BuiltInPolicyType.ATTRIBUTES,
            resource: 'user',
            query: { name: 'admin' },
        });

        wrapper.unmount();
    });

    it('should not submit while the query is not a JSON object', async () => {
        const { wrapper, httpClient } = mountKitComponent(APolicyForm, { type: BuiltInPolicyType.ATTRIBUTES }, HANDLERS);

        await flushPromises();

        const form = wrapper.findComponent(AAttributesPolicyForm);

        expect(form.find('[data-attributes-policy-query-invalid]').exists()).toBe(false);

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        expect(httpClient.requests.some((r) => r.method === 'POST' && r.url === 'policies')).toBe(false);

        await form.find('[data-attributes-policy-query] textarea').setValue('[1]');

        expect(form.find('[data-attributes-policy-query-invalid]').exists()).toBe(true);

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        expect(httpClient.requests.some((r) => r.method === 'POST' && r.url === 'policies')).toBe(false);

        wrapper.unmount();
    });

    it('should show the stored options, a resource it has no noun for included', async () => {
        const { wrapper } = mountKitComponent(AAttributesPolicyForm, {
            entity: {
                type: BuiltInPolicyType.ATTRIBUTES,
                resource: 'project',
                query: { owner: 'admin' },
            } as Record<string, unknown>,
        });

        await flushPromises();

        expect(wrapper.find('[data-attributes-policy-resource] .vc-form-select-value').text()).toEqual('project');
        expect(JSON.parse(wrapper.find<HTMLTextAreaElement>('[data-attributes-policy-query] textarea').element.value))
            .toEqual({ owner: 'admin' });

        wrapper.unmount();
    });
});
