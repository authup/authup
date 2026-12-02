/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createFakeClient } from '@authup/core-http-kit/testing';
import { mount } from '@vue/test-utils';
import vuecs from '@vuecs/core';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import AAccountPrompt from '../../../../src/components/workflows/authorize/AAccountPrompt.vue';
import { install } from '@authup/client-web-kit';
import type { Options } from '@authup/client-web-kit';

const noop = () => undefined;

function mountPrompt(identityName = 'jdoe') {
    const pinia = createPinia();
    const options: Options = {
        baseURL: 'http://fake.test',
        httpClient: createFakeClient({ handlers: {} }),
        pinia,
        isServer: true,
        cookieGet: noop,
        cookieSet: noop,
        cookieUnset: noop,
    };

    return mount(AAccountPrompt, {
        props: { identityName },
        global: {
            stubs: { VCIcon: true },
            plugins: [pinia, [vuecs, {}], [{ install }, options]],
        },
    });
}

describe('AAccountPrompt', () => {
    it('renders both a continue and a switch action', () => {
        const wrapper = mountPrompt();

        expect(wrapper.findAll('button')).toHaveLength(2);
    });

    it('shows the account as a row with its initial and name', () => {
        const wrapper = mountPrompt();
        const row = wrapper.findAll('button')[0];

        expect(row.text()).toContain('J');
        expect(row.text()).toContain('jdoe');
    });

    it('renders only the switch action without a resolved identity', () => {
        const wrapper = mountPrompt('');

        expect(wrapper.findAll('button')).toHaveLength(1);
    });

    it('emits continue on the primary button (continue as X)', async () => {
        const wrapper = mountPrompt();

        await wrapper.findAll('button')[0].trigger('click');
        expect(wrapper.emitted('continue')).toBeTruthy();
        expect(wrapper.emitted('switch')).toBeFalsy();
    });

    it('emits switch on the secondary button (use another account)', async () => {
        const wrapper = mountPrompt();

        await wrapper.findAll('button')[1].trigger('click');
        expect(wrapper.emitted('switch')).toBeTruthy();
        expect(wrapper.emitted('continue')).toBeFalsy();
    });
});
