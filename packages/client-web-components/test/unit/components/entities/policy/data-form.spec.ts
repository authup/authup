/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { APolicyDataForm } from '../../../../../src/index.ts';
import { mountKitComponent } from '../../../../utils/index.ts';

describe('APolicyDataForm', () => {
    it('should send a flag only once set, false included', async () => {
        const { wrapper } = mountKitComponent(APolicyDataForm, { fields: [{ key: 'secure', kind: 'boolean' }] }, {}, {}, { stubs: { VCIcon: true } });

        await flushPromises();

        const checkbox = wrapper.find('[data-check-data-field="secure"] [role="checkbox"]');

        await checkbox.trigger('click');
        await checkbox.trigger('click');

        const emitted = wrapper.emitted('changed')!.map(([value]) => value);

        expect(emitted).toEqual([{}, { secure: true }, { secure: false }]);
    });

    it('should assemble a typed record from its inputs, a dotted key as a path', async () => {
        const { wrapper } = mountKitComponent(APolicyDataForm, {
            fields: [{
                key: 'attributes',
                kind: 'record',
                fields: [
                    { key: 'name', kind: 'string' },
                    { key: 'attributes.team', kind: 'json' },
                ],
            }],
        }, {}, {}, { stubs: { VCIcon: true } });

        await flushPromises();

        await wrapper.find('[data-check-data-field="attributes.name"] input').setValue('admin');
        await wrapper.find('[data-check-data-field="attributes.attributes.team"] textarea').setValue('"a"');

        const emitted = wrapper.emitted('changed')!.map(([value]) => value);

        expect(emitted[0]).toEqual({});
        expect(emitted[emitted.length - 1]).toEqual({ attributes: { name: 'admin', attributes: { team: 'a' } } });

        await wrapper.find('[data-check-data-field="attributes.attributes.team"] textarea').setValue('{');

        expect(wrapper.emitted('changed')!.at(-1)).toEqual([null]);
    });
});
