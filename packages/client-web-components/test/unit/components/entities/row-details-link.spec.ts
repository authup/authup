/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import { flushPromises } from '@vue/test-utils';
import { createMemoryFilterStore } from '@vuecs/filters';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { defineComponent, h } from 'vue';
import { ARolesView, provideEntityCollectionViewStore } from '../../../../src/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const ROLE = {
    id: 'role-1',
    name: 'editor',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
};

async function mountRoles(presentation: string) {
    const host = defineComponent({
        setup() {
            provideEntityCollectionViewStore(createMemoryFilterStore({ presentation }));

            return () => h(ARolesView, { recordTo: (row) => `/roles/${row.id}` });
        },
    });

    const { wrapper } = mountKitComponent(host, {}, {
        'GET /roles': () => ({
            data: [ROLE],
            meta: {
                total: 1,
                limit: 10,
                offset: 0,
            },
        }),
    }, { translatorLocale: 'en' }, { stubs: { VCIcon: true } });

    await flushPromises();

    return wrapper;
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe.each(['table', 'grid'])('details link of a row (%s)', (presentation) => {
    it('should link the record for an actor who may update it', async () => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockResolvedValue(undefined);

        const wrapper = await mountRoles(presentation);

        expect(wrapper.get('[aria-label="Details"]').attributes('href')).toEqual('/roles/role-1');
    });

    it('should withhold the target without the update permission', async () => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockRejectedValue(new Error('denied'));

        const wrapper = await mountRoles(presentation);
        const link = wrapper.get('[aria-label="Details"]');

        expect(link.attributes('href')).toBeUndefined();
        expect(link.attributes('aria-disabled')).toEqual('true');
    });
});
