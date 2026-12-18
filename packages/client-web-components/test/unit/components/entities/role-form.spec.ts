/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Role } from '@authup/core-kit';
import type { Component } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ARoleForm from '../../../../src/components/entities/role/ARoleForm.vue';
import AUserForm from '../../../../src/components/entities/user/AUserForm.vue';
import { AAttributesEditor, AFormSubmit } from '../../../../src/components/utility/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const ENTITY_ID = '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e';
const REALM_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11';

function createEntity() : Role {
    return {
        id: ENTITY_ID,
        name: 'editor',
        displayName: null,
        description: null,
        builtIn: false,
        realmId: null,
        clientId: null,
        target: null,
        client: null,
        realm: null,
        pathId: null,
        path: null,
        attributes: { tier: 'gold' },
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
    };
}

describe('ARoleForm attributes', () => {
    it('should hand the editor the stored attributes and submit its patch', async () => {
        const entity = createEntity();
        const { wrapper, httpClient } = mountKitComponent(ARoleForm, { entity }, {
            'POST /roles/:id': (request) => ({
                data: { ...entity, ...(request.body as Record<string, unknown>) },
                meta: {},
            }),
        });

        await flushPromises();

        const editor = wrapper.findComponent(AAttributesEditor);

        expect(editor.props('value')).toEqual({ tier: 'gold' });

        await editor.vm.$emit('change', { patch: { tier: null, seats: 5 }, valid: true });
        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find((item) => item.method === 'POST');

        expect(request?.body).toMatchObject({ attributes: { tier: null, seats: 5 } });

        wrapper.unmount();
    });

    it('should block the submit while the editor is invalid', async () => {
        const { wrapper, httpClient } = mountKitComponent(ARoleForm, { entity: createEntity() });

        await flushPromises();

        await wrapper.findComponent(AAttributesEditor).vm.$emit('change', { patch: {}, valid: false });
        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        expect(wrapper.findComponent(AFormSubmit).props('isInvalid')).toBe(true);
        expect(httpClient.requests.some((item) => item.method === 'POST')).toBe(false);

        wrapper.unmount();
    });
});

describe('saving without touching the attributes', () => {
    it.each<[string, Component, string, Record<string, unknown>]>([
        ['ARoleForm', ARoleForm, 'roles', { ...createEntity() }],
        ['AUserForm', AUserForm, 'users', {
            id: ENTITY_ID,
            name: 'jane',
            displayName: 'Jane',
            email: 'jane@example.com',
            realmId: REALM_ID,
            attributes: { tier: 'gold' },
            updatedAt: '2026-01-01T00:00:00.000Z',
        }],
    ])('%s keeps the stored attributes when the saved row does not carry them', async (_name, component, collection, entity) => {
        const { wrapper, httpClient } = mountKitComponent(component, { entity }, {
            [`POST /${collection}/:id`]: (request) => {
                const { attributes, ...rest } = { ...entity, ...(request.body as Record<string, unknown>) };

                expect(attributes).toEqual({ tier: 'gold' });

                return { data: { ...rest, updatedAt: '2026-01-02T00:00:00.000Z' }, meta: {} };
            },
            '*': () => ({
                data: [],
                meta: {
                    total: 0,
                    limit: 10,
                    offset: 0,
                },
            }),
        });

        await flushPromises();

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        expect(wrapper.findComponent(AAttributesEditor).props('value')).toEqual({ tier: 'gold' });
        expect(wrapper.findAll('[data-attribute-row]')).toHaveLength(1);

        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const posts = httpClient.requests.filter((item) => item.method === 'POST' &&
            new URL(item.url, 'http://localhost').pathname.startsWith(`/${collection}/`));

        expect(posts).toHaveLength(2);
        expect(posts[1]?.body).not.toHaveProperty('attributes');

        wrapper.unmount();
    });
});
