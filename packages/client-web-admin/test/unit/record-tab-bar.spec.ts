/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import RecordTabBar from '../../src/record/RecordTabBar.vue';
import { mountWithAdminContext } from '../utils/index.ts';

describe('record tab bar', () => {
    it('renders a link per item and keeps the attributes of the caller', async () => {
        const Host = defineComponent({
            render: () => h(RecordTabBar, {
                items: [{ name: 'Overview', url: '/users/1' }, { name: 'Access', url: '/users/1/access' }],
                'data-record-tabs': '',
            }),
        });

        const { wrapper } = await mountWithAdminContext(Host);
        const links = wrapper.findAll('[data-record-tabs] a');

        expect(links.map((link) => link.text())).toEqual(['Overview', 'Access']);
        expect(links.map((link) => link.attributes('href'))).toEqual(['/users/1', '/users/1/access']);

        wrapper.unmount();
    });
});
