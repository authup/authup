/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyTypeDescription } from '@authup/core-http-kit';
import type { JSONSchema } from '@authup/access';
import { BuiltInPolicyType } from '@authup/access';
import type { Policy } from '@authup/core-kit';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import APolicyForm from '../../../../../src/components/entities/policy/APolicyForm.vue';
import APolicyTypePicker from '../../../../../src/components/entities/policy/APolicyTypePicker.vue';
import { AFormSubmit } from '../../../../../src/components/utility/index.ts';
import { mountKitComponent } from '../../../../utils/index.ts';

const ID = '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e';

const TYPES : PolicyTypeDescription[] = [
    {
        type: BuiltInPolicyType.DATE,
        builtIn: true,
        options: null,
        data: {},
    },
    {
        type: 'ipList',
        builtIn: false,
        options: {
            type: 'object',
            properties: {
                ips: {
                    type: 'array',
                    items: { type: 'string' },
                    minItems: 1,
                },
                mode: { type: 'string', enum: ['allow', 'deny'] },
                limit: { type: 'number' },
                extra: { type: 'object' },
            },
            required: ['ips', 'mode'],
        },
        data: {},
    },
    {
        type: 'flagType',
        builtIn: false,
        options: {
            type: 'object',
            properties: {
                items: { type: 'array', items: { type: 'string' } },
                tags: {
                    type: 'array',
                    items: { type: 'string' },
                    minItems: 1,
                },
                enabled: { type: 'boolean' },
            },
            required: ['items', 'enabled'],
        },
        data: {},
    },
    {
        type: 'plainType',
        builtIn: false,
        options: null,
        data: {},
    },
];

const typesHandler = () => ({ data: TYPES, meta: { total: TYPES.length } });

const policy = (type: string, options: Record<string, unknown>) : Policy => ({
    id: ID,
    type,
    name: 'custom',
    invert: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...options,
} as Policy);

const updated = (type: string) => () => ({ data: policy(type, {}), meta: {} });

describe('custom policy types', () => {
    it('should list a registered type after the built-ins, marked custom', async () => {
        const { wrapper } = mountKitComponent(APolicyTypePicker, {}, { 'GET /policies/@types': typesHandler });

        await flushPromises();

        const items = wrapper.findAll('.a-picker-item');

        expect(items.at(-3)?.text()).toContain('ipList');
        expect(items.at(-1)?.text()).toContain('plainType');
        expect(items.filter((item) => item.find('[data-picker-custom]').exists())).toHaveLength(3);

        wrapper.unmount();
    });

    it('should generate the options form from the type description', async () => {
        const { wrapper, httpClient } = mountKitComponent(
            APolicyForm,
            {
                entity: policy('ipList', {
                    ips: ['10.0.0.1'],
                    mode: 'allow',
                    limit: 5,
                }),
            },
            {
                'GET /policies/@types': typesHandler,
                [`POST /policies/${ID}`]: updated('ipList'),
            },
        );

        await flushPromises();

        expect(wrapper.findAll('[data-generated-field]').map((field) => field.attributes('data-generated-field')))
            .toEqual(['ips', 'mode', 'limit', 'extra']);

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find((r) => r.method === 'POST' && r.url === `policies/${ID}`);

        expect(request?.body).toMatchObject({
            ips: ['10.0.0.1'],
            mode: 'allow',
            limit: 5,
            extra: null,
        });

        wrapper.unmount();
    });

    it('should submit an items option, an absent optional list and an untouched required boolean', async () => {
        const { wrapper, httpClient } = mountKitComponent(
            APolicyForm,
            { entity: policy('flagType', { items: ['a'] }) },
            {
                'GET /policies/@types': typesHandler,
                [`POST /policies/${ID}`]: updated('flagType'),
            },
        );

        await flushPromises();

        expect(wrapper.findComponent(AFormSubmit).props('isInvalid')).toBe(false);

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find((r) => r.method === 'POST' && r.url === `policies/${ID}`);

        expect(request?.body).toMatchObject({
            items: ['a'],
            tags: null,
            enabled: false,
        });

        wrapper.unmount();
    });

    it('should hold the submit while a required option is missing', async () => {
        const { wrapper } = mountKitComponent(
            APolicyForm,
            { type: 'ipList' },
            { 'GET /policies/@types': typesHandler },
        );

        await flushPromises();

        expect(wrapper.findComponent(AFormSubmit).props('isInvalid')).toBe(true);

        wrapper.unmount();
    });

    it('should edit the options of a type without a description as JSON', async () => {
        const { wrapper, httpClient } = mountKitComponent(
            APolicyForm,
            { entity: policy('plainType', { foo: 1 }) },
            {
                'GET /policies/@types': typesHandler,
                [`POST /policies/${ID}`]: updated('plainType'),
            },
        );

        await flushPromises();

        const textarea = wrapper.find('[data-policy-options-json]');

        expect(JSON.parse((textarea.element as HTMLTextAreaElement).value)).toEqual({ foo: 1 });

        await textarea.setValue('{ "bar"');

        expect(wrapper.find('[data-policy-options-json-invalid]').exists()).toBe(true);
        expect(wrapper.findComponent(AFormSubmit).props('isInvalid')).toBe(true);

        await textarea.setValue('{ "bar": 2, "invert": true }');
        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find((r) => r.method === 'POST' && r.url === `policies/${ID}`);

        expect(request?.body).toMatchObject({
            foo: null,
            bar: 2,
            invert: false,
        });

        wrapper.unmount();
    });

    it('should show the options of a type the server does not register, read only', async () => {
        const { wrapper } = mountKitComponent(
            APolicyForm,
            { entity: policy('ghostType', { ips: ['10.0.0.1'] }) },
            { 'GET /policies/@types': typesHandler },
        );

        await flushPromises();

        expect(wrapper.find('[data-policy-type-unregistered]').text()).toContain('ghostType');
        expect(wrapper.find('[data-policy-options-stored]').text()).toContain('["10.0.0.1"]');
        expect(wrapper.find('[data-generated-field]').exists()).toBe(false);
        expect(wrapper.find('[data-policy-options-json]').exists()).toBe(false);

        wrapper.unmount();
    });

    it.each([
        ['a union', { oneOf: [{ type: 'object', properties: { a: { type: 'string' } } }, { type: 'object', properties: { b: { type: 'string' } } }] }],
        ['free keys', { type: 'object', additionalProperties: { type: 'string' } }],
    ] as [string, JSONSchema][])('should edit options described as %s as JSON', async (_name, options) => {
        const { wrapper, httpClient } = mountKitComponent(
            APolicyForm,
            { entity: policy('unionType', { a: 'x' }) },
            {
                'GET /policies/@types': () => ({
                    data: [{
                        type: 'unionType',
                        builtIn: false,
                        options,
                        data: {},
                    }],
                    meta: { total: 1 },
                }),
                [`POST /policies/${ID}`]: updated('unionType'),
            },
        );

        await flushPromises();

        await wrapper.get('textarea[data-policy-options-json]').setValue('{ "b": "y" }');
        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find((r) => r.method === 'POST' && r.url === `policies/${ID}`);

        expect(request?.body).toMatchObject({ a: null, b: 'y' });

        wrapper.unmount();
    });
});
