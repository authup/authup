/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import vuecs from '@vuecs/core';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { AFormSection } from '../../../../src/index.ts';

function mountSection(props: Record<string, unknown> = {}, defaults: Record<string, unknown> = {}) {
    const wrapper = mount(AFormSection, {
        props: { title: 'General', ...props },
        global: { plugins: [[vuecs, { defaults }]] },
    });

    const section = wrapper.find('section');

    return {
        layout: section.attributes('data-layout'),
        columns: section.attributes('data-columns'),
        unmount: () => wrapper.unmount(),
    };
}

describe('AFormSection', () => {
    it('should lay the title beside two field columns by default', () => {
        const section = mountSection();

        expect([section.layout, section.columns]).toEqual(['aside', '2']);

        section.unmount();
    });

    it('should take the layout and columns it is given', () => {
        const section = mountSection({ layout: 'stacked', columns: 1 });

        expect([section.layout, section.columns]).toEqual(['stacked', '1']);

        section.unmount();
    });

    it('should take an app-wide default over its own, and a prop over both', () => {
        const defaults = { formSection: { layout: 'stacked', columns: 1 } };

        const app = mountSection({}, defaults);

        expect([app.layout, app.columns]).toEqual(['stacked', '1']);
        app.unmount();

        const prop = mountSection({ layout: 'aside' }, defaults);

        expect([prop.layout, prop.columns]).toEqual(['aside', '1']);
        prop.unmount();
    });
});
