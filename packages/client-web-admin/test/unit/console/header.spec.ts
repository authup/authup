/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises, mount } from '@vue/test-utils';
import vuecs from '@vuecs/core';
import installNavigation from '@vuecs/navigation';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { reactive, ref } from 'vue';

// The header reads no session at all: what it renders cannot depend on one.
vi.mock('@authup/client-web-kit', () => ({
    createColorMode: () => ({ isDark: ref(false) }),
    useTranslationsForNamespace: (_namespace: string, items: { key: string }[]) => reactive(
        Object.fromEntries(items.map((item) => [item.key, item.key])),
    ),
}));

vi.mock('@authup/client-web-components', () => ({
    AColorModeSwitcher: { name: 'AColorModeSwitcher', template: '<button class="color-mode" />' },
    ALanguageSwitcherDropdown: { name: 'ALanguageSwitcherDropdown', template: '<button class="language" />' },
}));

vi.mock('../../../src/console/config/layout/index.ts', () => ({ LayoutTopNavigation: [{ name: 'General', icon: 'fa6-solid:house' }] }));

describe('components/header', () => {
    it('should carry colour mode and language, and no session controls', async () => {
        const { default: PageHeader } = await import('../../../src/console/components/header.vue');
        const wrapper = mount(PageHeader, {
            global: {
                plugins: [[vuecs, {}], installNavigation],
                stubs: { VCIcon: true },
            },
        });

        await flushPromises();

        const gadgets = wrapper.find('.navbar-gadgets');

        expect(gadgets.find('.color-mode').exists()).toBe(true);
        expect(gadgets.find('.language').exists()).toBe(true);
        expect(gadgets.findAll('li')).toHaveLength(2);

        expect(wrapper.find('a[href*="/console/account"]').exists()).toBe(false);
        expect(wrapper.find('[href="/logout"]').exists()).toBe(false);
        expect(wrapper.find('[aria-haspopup="menu"]').exists()).toBe(false);
    });
});
