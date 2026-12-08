/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { AUserPasswordForm } from '../../../../src/components/entities/user/index.ts';
import { ARealmMatchPolicyForm } from '../../../../src/components/entities/policy/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

describe('AUserPasswordForm', () => {
    it('should show the passwords when the visibility label is clicked', async () => {
        const { wrapper } = mountKitComponent(AUserPasswordForm, { id: 'u1' });

        await flushPromises();

        expect(wrapper.findAll('input[type="password"]')).toHaveLength(2);

        const label = wrapper.findAll('label').find((element) => element.attributes('for') && element.text().includes('Show'));

        expect(label).toBeDefined();

        const control = wrapper.get(`#${label!.attributes('for')}`);

        await control.trigger('click');
        await flushPromises();

        expect(wrapper.findAll('input[type="password"]')).toHaveLength(0);
        expect(wrapper.findAll('input[type="text"]')).toHaveLength(2);
    });
});

describe('ARealmMatchPolicyForm', () => {
    it('should name each switch by its label and emit the toggled flag', async () => {
        const { wrapper } = mountKitComponent(ARealmMatchPolicyForm, { entity: {} });

        await flushPromises();

        const switches = wrapper.findAll('[role="switch"]');

        expect(switches).toHaveLength(2);

        for (const element of switches) {
            const id = element.attributes('id');

            expect(id).toBeTruthy();
            expect(wrapper.find(`label[for="${id}"]`).exists()).toBe(true);
        }

        await switches[0]!.trigger('click');
        await flushPromises();

        const updated = wrapper.emitted('updated') as [{ data: Record<string, unknown> }][] | undefined;

        expect(updated?.at(-1)?.[0].data.attributeNameStrict).toBe(true);

        await switches[1]!.trigger('click');
        await flushPromises();

        const next = wrapper.emitted('updated') as [{ data: Record<string, unknown> }][];

        expect(next.at(-1)?.[0].data.attributeNullMatchAll).toBe(true);
    });
});
