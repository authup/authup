/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { JSONSchema } from '@authup/access';
import type { Policy } from '@authup/core-kit';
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

    it.each([
        [{ type: 'string', minLength: 3 }, 'ab', 'abc'],
        [{ type: 'string', maxLength: 3 }, 'abcd', 'abc'],
        [{ type: 'string', pattern: '^\\p{Lu}' }, 'abc', 'Äbc'],
        // valid without the unicode flag only
        [{ type: 'string', pattern: '^\\-a' }, 'a', '-a'],
        [{ type: 'number', minimum: 3 }, 2, 3],
        [{ type: 'number', maximum: 3 }, 4, 3],
        [{ type: 'integer', exclusiveMinimum: 3 }, 3, 4],
        [{ type: 'integer', exclusiveMaximum: 3 }, 3, 2],
    ] as [JSONSchema, unknown, unknown][])('should hold an option to the bounds of %j', async (property, refused, accepted) => {
        const mountWith = async (value: unknown) => {
            const { wrapper } = mountKitComponent(APolicyGeneratedForm, {
                schema: { type: 'object', properties: { option: property } },
                entity: { option: value } as Partial<Policy>,
            });

            await flushPromises();

            const { v } = wrapper.vm;

            wrapper.unmount();

            return v.$invalid.value;
        };

        expect(await mountWith(refused)).toBe(true);
        expect(await mountWith(accepted)).toBe(false);
    });

    it('should leave a pattern that is no regular expression to the server', async () => {
        const { wrapper } = mountKitComponent(APolicyGeneratedForm, {
            schema: { type: 'object', properties: { option: { type: 'string', pattern: '(' } } },
            entity: { option: 'abc' } as Partial<Policy>,
        });

        await flushPromises();

        expect(wrapper.vm.v.$invalid.value).toBe(false);

        wrapper.unmount();
    });

    it('should refuse an emptied required option edited as JSON', async () => {
        const { wrapper } = mountKitComponent(APolicyGeneratedForm, {
            schema: {
                type: 'object',
                properties: { rules: { type: 'object' } },
                required: ['rules'],
            },
            entity: { rules: { a: 1 } } as Partial<Policy>,
        });

        await flushPromises();
        expect(wrapper.vm.v.$invalid.value).toBe(false);

        await field(wrapper, 'rules').get('textarea').setValue('');
        await flushPromises();

        expect(wrapper.vm.v.$invalid.value).toBe(true);
        expect(field(wrapper, 'rules').text()).toContain('The value is required');

        wrapper.unmount();
    });

    it('should head a list with the label of its option', async () => {
        const { wrapper } = mountKitComponent(APolicyGeneratedForm, { schema: SCHEMA });

        await flushPromises();

        expect(field(wrapper, 'properties').text()).toContain('properties');
        expect(field(wrapper, 'properties').text()).not.toContain('Names');

        wrapper.unmount();
    });

    it('should follow a changed schema and keep what was entered', async () => {
        const { wrapper } = mountKitComponent(APolicyGeneratedForm, { schema: { type: 'object', properties: { kept: { type: 'string' }, dropped: { type: 'string' } } } });

        await flushPromises();
        await field(wrapper, 'kept').get('input').setValue('abc');
        await field(wrapper, 'dropped').get('input').setValue('abc');

        await wrapper.setProps({
            schema: {
                type: 'object',
                properties: { kept: { type: 'string', minLength: 5 }, added: { type: 'boolean' } },
                required: ['added'],
            },
        });
        await flushPromises();

        expect(wrapper.findAll('[data-generated-field]').map((el) => el.attributes('data-generated-field'))).toEqual(['kept', 'added']);
        expect(field(wrapper, 'kept').get('input').element.value).toEqual('abc');
        // the bound of the new schema
        expect(wrapper.vm.v.$invalid.value).toBe(true);

        await field(wrapper, 'kept').get('input').setValue('abcde');
        await flushPromises();

        expect(wrapper.vm.v.$invalid.value).toBe(false);

        wrapper.unmount();
    });
});

describe('AFormInputList', () => {
    it('should start with as many rows as the list must hold', async () => {
        const { wrapper } = mountKitComponent(AFormInputList, { names: ['ab'], minItems: 5 });

        await flushPromises();

        expect(wrapper.findAll('input')).toHaveLength(5);

        wrapper.unmount();
    });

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
