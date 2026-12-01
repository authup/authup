/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import vuecs from '@vuecs/core';
import { install as installForms } from '@vuecs/forms';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { AFormSwitchRow } from '../../../../src/components/utility/index.ts';

describe('AFormSwitchRow', () => {
    it('should describe the switch by its hint', () => {
        const wrapper = mount(AFormSwitchRow, {
            props: { label: 'Hash secret', hint: 'Cannot be read again later.' },
            global: { plugins: [[vuecs, {}], installForms] },
        });

        const control = wrapper.find('[role="switch"]');
        const describedBy = control.attributes('aria-describedby');

        expect(describedBy).toBeTruthy();
        expect(wrapper.find(`#${describedBy}`).text()).toEqual('Cannot be read again later.');
    });

    it('should not point at a hint it does not render', () => {
        const wrapper = mount(AFormSwitchRow, {
            props: { label: 'Active' },
            global: { plugins: [[vuecs, {}], installForms] },
        });

        expect(wrapper.find('[role="switch"]').attributes('aria-describedby')).toBeUndefined();
    });
});
