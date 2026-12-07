/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises } from '@vue/test-utils';
import { VCFormSelect } from '@vuecs/forms';
import { describe, expect, it } from 'vitest';
import ARealmForm from '../../../../src/components/entities/realm/ARealmForm.vue';
import { AFormSubmit } from '../../../../src/components/utility/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const ENTITY_ID = '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e';

describe('ARealmForm (workflow settings)', () => {
    it('should show the stored settings and submit inherit / on / off as null / true / false', async () => {
        const entity = {
            id: ENTITY_ID,
            name: 'acme',
            displayName: null,
            description: null,
            builtIn: false,
            registrationEnabled: false,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
        };

        const { wrapper, httpClient } = mountKitComponent(ARealmForm, { entity }, {
            'POST /realms/:id': (request) => ({
                data: { ...entity, ...(request.body as Record<string, unknown>) },
                meta: {},
            }),
        });

        await flushPromises();

        const selects = wrapper.findAllComponents(VCFormSelect);

        expect(selects.map((select) => select.props('modelValue'))).toEqual(['off', 'inherit', 'inherit']);

        await selects[1].vm.$emit('update:modelValue', 'on');
        await selects[0].vm.$emit('update:modelValue', 'inherit');
        await wrapper.findComponent(AFormSubmit).emit('submit');
        await flushPromises();

        const request = httpClient.requests.find((item) => item.method === 'POST');

        expect(request?.body).toMatchObject({
            registrationEnabled: null,
            passwordRecoveryEnabled: true,
            emailVerificationEnabled: null,
        });
    });

    it('should show inherit again when a refreshed record no longer carries a setting', async () => {
        const entity = {
            id: ENTITY_ID,
            name: 'acme',
            displayName: null,
            description: null,
            builtIn: false,
            registrationEnabled: false,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
        };

        const { wrapper } = mountKitComponent(ARealmForm, { entity });

        await flushPromises();

        const { registrationEnabled, ...cleared } = entity;

        expect(registrationEnabled).toBe(false);

        await wrapper.setProps({ entity: { ...cleared, updatedAt: '2026-01-02T00:00:00.000Z' } });
        await flushPromises();

        const selects = wrapper.findAllComponents(VCFormSelect);

        expect(selects.map((select) => select.props('modelValue'))).toEqual(['inherit', 'inherit', 'inherit']);
    });
});
