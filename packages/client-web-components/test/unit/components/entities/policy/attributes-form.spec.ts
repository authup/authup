/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '@authup/access';
import { VCFormSelect, VCFormSelectSearch } from '@vuecs/forms';
import { flushPromises } from '@vue/test-utils';
import type { BaseWrapper } from '@vue/test-utils';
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

const USER_SCHEMA = {
    'GET /schemas': () => ({
        data: [{
            name: 'user',
            strict: true,
            indexes: null,
            types: {
                name: { type: 'string' },
                createdAt: { type: 'date' },
                active: { type: 'boolean' },
                age: { type: 'integer' },
            },
            fields: {
                default: ['name', 'createdAt', 'active', 'age'],
                allowed: null,
                required: null,
            },
        }],
        meta: {},
    }),
};

type FormVM = { v: { fields: { query: { $model: { value: unknown } } } } };

function readQuery(wrapper: { vm: unknown }) : unknown {
    return (wrapper.vm as FormVM).v.fields.query.$model.value;
}

async function mountStored(query: Record<string, unknown>, resource: string | null = 'user') {
    const { wrapper } = mountKitComponent(AAttributesPolicyForm, {
        entity: {
            type: BuiltInPolicyType.ATTRIBUTES,
            resource,
            query,
        } as Record<string, unknown>,
    }, USER_SCHEMA);

    await flushPromises();
    await flushPromises();

    return wrapper;
}

function isJSONMode(wrapper: BaseWrapper<Node>) : boolean {
    return wrapper.find('[data-attributes-policy-query] textarea').exists();
}

async function pickField(scope: BaseWrapper<Node>, field: string) {
    scope.findComponent(VCFormSelectSearch).vm.$emit('update:modelValue', field);
    await flushPromises();
}

describe('AAttributesPolicyForm', () => {
    it('should submit the resource and the query as an object', async () => {
        const { wrapper, httpClient } = mountKitComponent(APolicyForm, { type: BuiltInPolicyType.ATTRIBUTES }, HANDLERS);

        await flushPromises();

        const form = wrapper.findComponent(AAttributesPolicyForm);

        form.findComponent(VCFormSelect).vm.$emit('update:modelValue', 'user');
        await form.find('[data-attributes-policy-mode="json"]').trigger('click');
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

        await form.find('[data-attributes-policy-mode="json"]').trigger('click');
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
        expect(wrapper.find<HTMLInputElement>('[data-attributes-rule-field] input, input[data-attributes-rule-field]').element.value)
            .toEqual('owner');
        expect(wrapper.find<HTMLInputElement>('[data-attributes-rule-value] input, input[data-attributes-rule-value]').element.value)
            .toEqual('admin');

        wrapper.unmount();
    });

    it('should submit the query its rules build, nested groups included', async () => {
        const { wrapper, httpClient } = mountKitComponent(APolicyForm, { type: BuiltInPolicyType.ATTRIBUTES }, HANDLERS);

        await flushPromises();

        const form = wrapper.findComponent(AAttributesPolicyForm);

        const setRule = async (index: number, field: string, value: string) => {
            const rule = form.findAll('[data-attributes-rule]')[index]!;

            await pickField(rule, field);
            await rule.find('input[data-attributes-rule-value]').setValue(value);
        };

        await setRule(0, 'name', 'admin');
        await form.find('[data-attributes-rule-add-group]').trigger('click');
        await setRule(1, 'email', 'a@b.c');
        await form.findAll('[data-attributes-rule-group="or"] [data-attributes-rule-add]')[0]!.trigger('click');
        await setRule(2, 'email', 'd@e.f');
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find((r) => r.method === 'POST' && r.url === 'policies');

        expect(request?.body).toMatchObject({
            query: {
                name: 'admin',
                $or: [{ email: 'a@b.c' }, { email: 'd@e.f' }],
            },
        });

        wrapper.unmount();
    });

    it('should not submit while a rule is incomplete', async () => {
        const { wrapper, httpClient } = mountKitComponent(APolicyForm, { type: BuiltInPolicyType.ATTRIBUTES }, HANDLERS);

        await flushPromises();

        const form = wrapper.findComponent(AAttributesPolicyForm);

        expect(form.find('[data-attributes-policy-rules-incomplete]').exists()).toBe(false);

        await pickField(form, 'name');

        expect(form.find('[data-attributes-policy-rules-incomplete]').exists()).toBe(true);

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        expect(httpClient.requests.some((r) => r.method === 'POST' && r.url === 'policies')).toBe(false);

        wrapper.unmount();
    });

    it('should open a query the rules cannot show as JSON, and keep it there', async () => {
        const { wrapper } = mountKitComponent(AAttributesPolicyForm, {
            entity: {
                type: BuiltInPolicyType.ATTRIBUTES,
                query: { tags: { $elemMatch: { name: 'a' } } },
            } as Record<string, unknown>,
        });

        await flushPromises();

        expect(wrapper.find('[data-attributes-policy-rules-unsupported]').exists()).toBe(true);
        expect(JSON.parse(wrapper.find<HTMLTextAreaElement>('[data-attributes-policy-query] textarea').element.value))
            .toEqual({ tags: { $elemMatch: { name: 'a' } } });

        await wrapper.find('[data-attributes-policy-mode="rules"]').trigger('click');

        expect(wrapper.find('[data-attributes-rule]').exists()).toBe(false);
        expect(wrapper.find('[data-attributes-policy-query] textarea').exists()).toBe(true);

        wrapper.unmount();
    });

    it('should carry the query across a switch between rules and JSON', async () => {
        const { wrapper } = mountKitComponent(AAttributesPolicyForm, {
            entity: {
                type: BuiltInPolicyType.ATTRIBUTES,
                query: { name: { $in: ['alice', 'bob'] } },
            } as Record<string, unknown>,
        });

        await flushPromises();

        await wrapper.find('[data-attributes-policy-mode="json"]').trigger('click');

        const textarea = wrapper.find<HTMLTextAreaElement>('[data-attributes-policy-query] textarea');

        expect(JSON.parse(textarea.element.value)).toEqual({ name: { $in: ['alice', 'bob'] } });

        await textarea.setValue('{ "$or": [{ "a": 1 }, { "b": 2 }] }');
        await wrapper.find('[data-attributes-policy-mode="rules"]').trigger('click');

        expect(wrapper.find('[data-attributes-rule-group]').attributes('data-attributes-rule-group')).toEqual('or');
        expect(wrapper.findAll('[data-attributes-rule]')).toHaveLength(2);

        wrapper.unmount();
    });

    it('should type a value by the field type the resource declares', async () => {
        const { wrapper, httpClient } = mountKitComponent(APolicyForm, { type: BuiltInPolicyType.ATTRIBUTES }, {
            ...HANDLERS,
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
        });

        await flushPromises();

        const form = wrapper.findComponent(AAttributesPolicyForm);

        form.findComponent(VCFormSelect).vm.$emit('update:modelValue', 'user');
        await flushPromises();

        expect(form.findComponent(VCFormSelectSearch).props('options')).toEqual([
            { value: 'active', label: 'active' },
            { value: 'age', label: 'age' },
        ]);

        await pickField(form, 'active');

        const value = form.findAllComponents(VCFormSelect)
            .find((select) => (select.props('options') as { value: string }[]).some((option) => option.value === 'true'));

        value!.vm.$emit('update:modelValue', 'true');
        await form.find('[data-attributes-rule-add]').trigger('click');

        const rules = form.findAll('[data-attributes-rule]');

        await pickField(rules[1]!, 'age');
        await rules[1]!.find('input[data-attributes-rule-value]').setValue('42');
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find((r) => r.method === 'POST' && r.url === 'policies');

        expect(request?.body).toMatchObject({ resource: 'user', query: { active: true, age: 42 } });

        wrapper.unmount();
    });

    it('should switch an unfinished draft to JSON showing the last valid query', async () => {
        const { wrapper } = mountKitComponent(AAttributesPolicyForm, {
            entity: {
                type: BuiltInPolicyType.ATTRIBUTES,
                query: { name: 'alice' },
            } as Record<string, unknown>,
        });

        await flushPromises();

        await wrapper.find('input[data-attributes-rule-value]').setValue('bob');
        await wrapper.find('[data-attributes-rule-add]').trigger('click');
        expect(wrapper.find('[data-attributes-policy-rules-incomplete]').exists()).toBe(true);

        await wrapper.find('[data-attributes-policy-mode="json"]').trigger('click');

        expect(JSON.parse(wrapper.find<HTMLTextAreaElement>('[data-attributes-policy-query] textarea').element.value))
            .toEqual({ name: 'bob' });

        wrapper.unmount();
    });

    it('should switch to JSON after the last rule of a new draft is removed', async () => {
        const { wrapper } = mountKitComponent(AAttributesPolicyForm, {});

        await flushPromises();

        await wrapper.find('[data-attributes-rule-remove]').trigger('click');
        await wrapper.find('[data-attributes-policy-mode="json"]').trigger('click');

        const textarea = wrapper.find<HTMLTextAreaElement>('[data-attributes-policy-query] textarea');

        expect(textarea.exists()).toBe(true);
        expect(textarea.element.value).toEqual('');

        wrapper.unmount();
    });

    it('should open a stored match-all query as JSON and save it unchanged', async () => {
        const { wrapper } = mountKitComponent(AAttributesPolicyForm, {
            entity: {
                type: BuiltInPolicyType.ATTRIBUTES,
                query: {},
            } as Record<string, unknown>,
        });

        await flushPromises();

        expect(wrapper.find('[data-attributes-policy-rules-incomplete]').exists()).toBe(false);
        expect(JSON.parse(wrapper.find<HTMLTextAreaElement>('[data-attributes-policy-query] textarea').element.value))
            .toEqual({});
        expect(readQuery(wrapper)).toEqual({});

        wrapper.unmount();
    });

    it('should submit a match-all query', async () => {
        const { wrapper, httpClient } = mountKitComponent(APolicyForm, { type: BuiltInPolicyType.ATTRIBUTES }, HANDLERS);

        await flushPromises();

        const form = wrapper.findComponent(AAttributesPolicyForm);

        await form.find('[data-attributes-policy-mode="json"]').trigger('click');
        await form.find('[data-attributes-policy-query] textarea').setValue('{}');
        await flushPromises();
        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find((r) => r.method === 'POST' && r.url === 'policies');

        expect(request?.body).toMatchObject({ query: {} });

        wrapper.unmount();
    });

    it('should retype an entered value when the resource schema arrives', async () => {
        const { wrapper, httpClient } = mountKitComponent(APolicyForm, { type: BuiltInPolicyType.ATTRIBUTES }, {
            ...HANDLERS,
            'GET /schemas': () => ({
                data: [{
                    name: 'user',
                    strict: true,
                    indexes: null,
                    types: { active: { type: 'boolean' } },
                    fields: {
                        default: ['active'],
                        allowed: null,
                        required: null,
                    },
                }],
                meta: {},
            }),
        });

        await flushPromises();

        const form = wrapper.findComponent(AAttributesPolicyForm);

        await pickField(form, 'active');
        await form.find('input[data-attributes-rule-value]').setValue('true');

        form.findComponent(VCFormSelect).vm.$emit('update:modelValue', 'user');
        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find((r) => r.method === 'POST' && r.url === 'policies');

        expect(request?.body).toMatchObject({ resource: 'user', query: { active: true } });

        wrapper.unmount();
    });

    it('should keep a stored list when only the operator changes', async () => {
        const { wrapper } = mountKitComponent(AAttributesPolicyForm, {
            entity: {
                type: BuiltInPolicyType.ATTRIBUTES,
                query: { age: { $in: [1, 2] } },
            } as Record<string, unknown>,
        });

        await flushPromises();

        const operator = wrapper.findAllComponents(VCFormSelect)
            .find((select) => (select.props('options') as { value: string }[]).some((option) => option.value === 'nin'));

        operator!.vm.$emit('update:modelValue', 'nin');
        await flushPromises();

        await wrapper.find('[data-attributes-policy-mode="json"]').trigger('click');

        expect(JSON.parse(wrapper.find<HTMLTextAreaElement>('[data-attributes-policy-query] textarea').element.value))
            .toEqual({ age: { $nin: [1, 2] } });

        wrapper.unmount();
    });
    it('should offer the matching fields before the typed path and take the best match on Enter', async () => {
        const { wrapper } = mountKitComponent(AAttributesPolicyForm, {}, {
            ...HANDLERS,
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
        });

        await flushPromises();

        wrapper.findComponent(VCFormSelect).vm.$emit('update:modelValue', 'user');
        await flushPromises();

        const field = () => wrapper.findComponent(VCFormSelectSearch);

        field().vm.$emit('update:search', 'a');
        await flushPromises();

        expect(field().props('options')).toEqual([
            { value: 'active', label: 'active' },
            { value: 'age', label: 'age' },
            { value: 'a', label: 'a' },
        ]);

        await wrapper.find('input[data-attributes-rule-field]').trigger('keydown', { key: 'Enter' });

        expect(field().props('modelValue')).toEqual('active');

        field().vm.$emit('update:search', 'attributes.team');
        await flushPromises();

        expect(field().props('options')).toEqual([{ value: 'attributes.team', label: 'attributes.team' }]);

        await wrapper.find('input[data-attributes-rule-field]').trigger('keydown', { key: 'Enter' });

        expect(field().props('modelValue')).toEqual('attributes.team');

        wrapper.unmount();
    });
});

describe('AAttributesPolicyForm with a stored query and a late schema', () => {
    it.each([
        { name: { $gt: 'm' } },
        { createdAt: { $in: ['2024-01-01', '2024-02-01'] } },
        { age: { $contains: '1' } },
        { age: '5' },
        { active: { $in: [true] } },
        { name: '' },
    ])('should keep %j unchanged and edit it as JSON', async (query) => {
        const wrapper = await mountStored(query);

        expect(JSON.stringify(readQuery(wrapper))).toEqual(JSON.stringify(query));
        expect(isJSONMode(wrapper)).toBe(true);
        expect(JSON.parse(wrapper.find<HTMLTextAreaElement>('[data-attributes-policy-query] textarea').element.value))
            .toEqual(query);

        wrapper.unmount();
    });

    it('should keep a query the rules show under the field types in rules mode, unchanged', async () => {
        const query = { age: { $gt: 1 }, name: 'x' };
        const wrapper = await mountStored(query);

        expect(isJSONMode(wrapper)).toBe(false);
        expect(JSON.stringify(readQuery(wrapper))).toEqual(JSON.stringify(query));

        wrapper.unmount();
    });

    it('should keep a stored $and unchanged while no rule is edited', async () => {
        const query = { $and: [{ age: { $gt: 1 } }, { name: 'x' }] };
        const wrapper = await mountStored(query);

        expect(isJSONMode(wrapper)).toBe(false);
        expect(JSON.stringify(readQuery(wrapper))).toEqual(JSON.stringify(query));

        wrapper.unmount();
    });

    it('should apply the field type to a rule edited after the schema arrived', async () => {
        const wrapper = await mountStored({ name: { $startsWith: 'a' } });

        expect(isJSONMode(wrapper)).toBe(false);

        await pickField(wrapper, 'age');

        const operator = wrapper.findAllComponents(VCFormSelect)
            .find((select) => (select.props('options') as { value: string }[]).some((option) => option.value === 'gte'));

        expect((operator!.props('options') as { value: string }[]).map((option) => option.value))
            .toEqual(['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'in', 'nin', 'exists']);
        expect(operator!.props('modelValue')).toEqual('eq');

        await wrapper.find('input[data-attributes-rule-value]').setValue('5');

        expect(readQuery(wrapper)).toEqual({ age: 5 });

        wrapper.unmount();
    });
});

describe('AAttributesPolicyForm on an untyped field', () => {
    it.each([
        ['true', true],
        ['false', false],
        ['7', 7],
        ['-1.5', -1.5],
        ['null', null],
        ['"007"', '007'],
        ['007', '007'],
        ['admin', 'admin'],
    ])('should read %s as %j', async (input, expected) => {
        const { wrapper } = mountKitComponent(AAttributesPolicyForm, {});

        await flushPromises();

        await pickField(wrapper, 'attributes.verified');
        await wrapper.find('input[data-attributes-rule-value]').setValue(input);

        expect(readQuery(wrapper)).toEqual({ 'attributes.verified': expected });

        wrapper.unmount();
    });

    it('should read the text a string operator takes as written', async () => {
        const { wrapper } = mountKitComponent(AAttributesPolicyForm, {});

        await flushPromises();

        await pickField(wrapper, 'attributes.code');
        await wrapper.find('input[data-attributes-rule-value]').setValue('7');

        expect(readQuery(wrapper)).toEqual({ 'attributes.code': 7 });

        const operator = wrapper.findAllComponents(VCFormSelect)
            .find((select) => (select.props('options') as { value: string }[]).some((option) => option.value === 'contains'));

        operator!.vm.$emit('update:modelValue', 'contains');
        await flushPromises();

        expect(readQuery(wrapper)).toEqual({ 'attributes.code': { $contains: '7' } });

        wrapper.unmount();
    });

    it.each([
        [{ 'attributes.level': 5 }, '5'],
        [{ 'attributes.level': '5' }, '"5"'],
        [{ 'attributes.level': 'gold' }, 'gold'],
        [{ 'attributes.level': true }, 'true'],
        [{ 'attributes.level': 'true' }, '"true"'],
        [{ 'attributes.level': null }, 'null'],
        [{ 'attributes.level': { $in: [1, '1'] } }, '1, "1"'],
    ])('should show %j as %s and save it back unchanged', async (query, text) => {
        const wrapper = await mountStored(query, null);

        expect(isJSONMode(wrapper)).toBe(false);

        const input = wrapper.find<HTMLInputElement>('input[data-attributes-rule-value]');

        expect(input.element.value).toEqual(text);

        await input.setValue(text);

        expect(JSON.stringify(readQuery(wrapper))).toEqual(JSON.stringify(query));

        wrapper.unmount();
    });

    it('should name the rule builder by the label of its group, and share no id between its controls', async () => {
        const wrapper = await mountStored({ $or: [{ name: 'a' }, { age: 5, active: true }] });

        const query = wrapper.get('[data-attributes-policy-query]');
        const builder = query.get('[data-attributes-rule-group]');

        expect(builder.attributes('role')).toEqual('group');
        expect(query.get(`[id="${builder.attributes('aria-labelledby')}"]`).text()).toEqual('Query');

        const ids = query.findAll('[id]').map((el) => el.attributes('id'));

        expect(new Set(ids).size).toEqual(ids.length);

        const nested = builder.get('[data-attributes-rule-group]');

        expect(nested.attributes('aria-label')).toEqual('All of');

        // the JSON editor is one control, so it takes the id the label points at
        await wrapper.get('[data-attributes-policy-mode="json"]').trigger('click');

        expect(query.get('textarea').attributes('id')).toEqual(query.get('label').attributes('for'));

        wrapper.unmount();
    });
});
