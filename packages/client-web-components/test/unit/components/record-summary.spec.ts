/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import type { RecordSummaryLoader, RecordViewSummary } from '../../../src/index.ts';
import { ARecordSummary } from '../../../src/index.ts';
import { mountKitComponent } from '../../utils/index.ts';

const ITEMS = [{ id: 'a', label: 'first' }, { id: 'b', label: 'second' }];

function mountSummary(load: RecordSummaryLoader, props: { to?: string } = {}) {
    return mountKitComponent(ARecordSummary, {
        label: 'Roles',
        entityId: 'one',
        load,
        ...props,
    }).wrapper;
}

describe('ARecordSummary', () => {
    it('should show the total and the first rows, as a plain card without a link', async () => {
        const wrapper = mountSummary(async () => ({ total: 7, items: ITEMS }));

        expect(wrapper.find('[data-count-total]').text()).not.toEqual('0');

        await flushPromises();

        expect(wrapper.text()).toContain('Roles');
        expect(wrapper.find('[data-count-total]').text()).toEqual('7');
        expect(wrapper.find('[data-count-subtitle]').text()).toEqual('first, second');
        expect(wrapper.find('a').exists()).toBe(false);
    });

    it('should show the newest event instead of the rows, and link to the view', async () => {
        const wrapper = mountSummary(async () => ({
            total: 2,
            items: ITEMS,
            latest: { label: 'Login', at: '2026-01-01T00:00:00.000Z' },
        }), { to: '/users/one/activity' });

        await flushPromises();

        expect(wrapper.find('[data-count-subtitle]').text()).toEqual('Login');
        expect(wrapper.find('[data-count-timestamp]').exists()).toBe(true);
        expect(wrapper.find('a').attributes('href')).toEqual('/users/one/activity');
    });

    it('should show the record it names last, whatever order the reads answer in', async () => {
        const slow = Promise.withResolvers<RecordViewSummary>();
        const wrapper = mountSummary(async (_client, id) => (id === 'one' ? slow.promise : { total: 2, items: [] }));

        await wrapper.setProps({ entityId: 'two' });
        slow.resolve({ total: 1, items: [] });
        await flushPromises();

        expect(wrapper.find('[data-count-total]').text()).toEqual('2');
    });
});
