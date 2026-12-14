/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { JSONSchema } from '@authup/access';
import { VCFormSelect } from '@vuecs/forms';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import APolicyGeneratedForm from '../../../../../src/components/entities/policy/generated/APolicyGeneratedForm.vue';
import AFormInputList from '../../../../../src/components/utility/form-input-list/AFormInputList.vue';
import { mountKitComponent } from '../../../../utils/index.ts';

const SCHEMA : JSONSchema = {
    type: 'object',
    properties: {
        endpoint: { type: 'string', enum: ['primary', 'secondary'] },
        properties: {
            type: 'array',
            items: {
                type: 'string',
                minLength: 1,
                maxLength: 4,
            },
        },
    },
    required: ['endpoint'],
};

const field = (wrapper: ReturnType<typeof mountKitComponent>['wrapper'], key: string) => wrapper.get(`[data-generated-field="${key}"]`);

describe('APolicyGeneratedForm', () => {
    it('should not refuse a required enum option before it is touched', async () => {
        const { wrapper } = mountKitComponent(APolicyGeneratedForm, { schema: SCHEMA });

        await flushPromises();

        expect(field(wrapper, 'endpoint').text()).not.toContain('alternatives');
        expect(field(wrapper, 'endpoint').text()).not.toContain('Choose a value');

        wrapper.unmount();
    });

    it('should name a missing choice once a required enum option is touched', async () => {
        const { wrapper } = mountKitComponent(APolicyGeneratedForm, { schema: SCHEMA });

        await flushPromises();

        const select = wrapper.findComponent(VCFormSelect);

        select.vm.$emit('update:modelValue', 'primary');
        await flushPromises();

        expect(field(wrapper, 'endpoint').text()).not.toContain('Choose a value');

        select.vm.$emit('update:modelValue', '');
        await flushPromises();

        expect(field(wrapper, 'endpoint').text()).toContain('Choose a value');
        expect(field(wrapper, 'endpoint').text()).not.toContain('alternatives');

        wrapper.unmount();
    });

    it('should hold a list entry to the length its option declares', async () => {
        const { wrapper } = mountKitComponent(APolicyGeneratedForm, { schema: SCHEMA });

        await flushPromises();

        await field(wrapper, 'properties').get('button').trigger('click');
        await flushPromises();

        expect(field(wrapper, 'properties').text()).not.toContain('length');

        const input = field(wrapper, 'properties').get('input');

        await input.setValue('a');
        await flushPromises();

        expect(field(wrapper, 'properties').text()).not.toContain('minimum length');

        await input.setValue('abcde');
        await flushPromises();

        expect(field(wrapper, 'properties').text()).toContain('The maximum length allowed is 4');

        wrapper.unmount();
    });
});

describe('AFormInputList', () => {
    it('should keep its entry rule for a caller that names none', async () => {
        const { wrapper } = mountKitComponent(AFormInputList, { names: ['a'] });

        await flushPromises();

        await wrapper.get('input').setValue('b');
        await flushPromises();

        expect(wrapper.text()).toContain('The minimum length allowed is 2');

        wrapper.unmount();
    });

    it('should show the issue of a prefilled entry before it is edited', async () => {
        const { wrapper } = mountKitComponent(AFormInputList, { names: ['a'] });

        await flushPromises();

        expect(wrapper.text()).toContain('The minimum length allowed is 2');

        wrapper.unmount();
    });

    it('should hold an entry to the bounds the list has now', async () => {
        const { wrapper } = mountKitComponent(AFormInputList, { names: ['abc'], itemMaxLength: 4 });

        await flushPromises();

        expect(wrapper.text()).not.toContain('maximum length');

        await wrapper.setProps({ itemMaxLength: 2 });
        await flushPromises();

        expect(wrapper.text()).toContain('The maximum length allowed is 2');

        wrapper.unmount();
    });
});
