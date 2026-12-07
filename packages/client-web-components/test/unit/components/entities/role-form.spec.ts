/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Role } from '@authup/core-kit';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ARoleForm from '../../../../src/components/entities/role/ARoleForm.vue';
import { AAttributesEditor, AFormSubmit } from '../../../../src/components/utility/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const ENTITY_ID = '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e';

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
