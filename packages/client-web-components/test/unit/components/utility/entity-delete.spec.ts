/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises } from '@vue/test-utils';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { AEntityDelete } from '../../../../src/components/utility/entity/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const deleteRequests = (requests: { method: string, url: string }[]) => requests.filter(
    (request) => request.method === 'DELETE',
);

describe('AEntityDelete', () => {
    it('should delete on click', async () => {
        const { wrapper, httpClient } = mountKitComponent(AEntityDelete, {
            entityId: 'abc',
            entityType: 'role',
            elementType: 'link',
            withPrompt: false,
        });

        await wrapper.find('a').trigger('click');
        await flushPromises();

        expect(deleteRequests(httpClient.requests)).toHaveLength(1);
    });

    it('should not delete when disabled', async () => {
        const { wrapper, httpClient } = mountKitComponent(AEntityDelete, {
            entityId: 'abc',
            entityType: 'role',
            elementType: 'link',
            withPrompt: false,
            disabled: true,
        });

        await wrapper.find('a').trigger('click');
        await flushPromises();

        expect(deleteRequests(httpClient.requests)).toHaveLength(0);
    });

    it('should reach its deleted listener when it unmounts before the delete settles', async () => {
        const pending = Promise.withResolvers<void>();
        const onDeleted = vi.fn();
        const { wrapper } = mountKitComponent(AEntityDelete, {
            entityId: 'abc',
            entityType: 'role',
            elementType: 'link',
            withPrompt: false,
            onDeleted,
        }, {
            'DELETE /roles/:id': async () => {
                await pending.promise;

                return { data: { id: 'abc', name: 'admin' }, meta: {} };
            },
        });

        await wrapper.find('a').trigger('click');
        wrapper.unmount();

        pending.resolve();
        await flushPromises();

        expect(onDeleted).toHaveBeenCalledTimes(1);
        expect(onDeleted.mock.calls[0]![0]).toMatchObject({ id: 'abc' });
    });

    it('should reach its failed listener when it unmounts before the delete fails', async () => {
        const pending = Promise.withResolvers<void>();
        const onFailed = vi.fn();
        const { wrapper } = mountKitComponent(AEntityDelete, {
            entityId: 'abc',
            entityType: 'role',
            elementType: 'link',
            withPrompt: false,
            onFailed,
        }, {
            'DELETE /roles/:id': async () => {
                await pending.promise;

                throw new Error('conflict');
            },
        });

        await wrapper.find('a').trigger('click');
        wrapper.unmount();

        pending.resolve();
        await flushPromises();

        expect(onFailed).toHaveBeenCalledTimes(1);
    });

    it('should emit while mounted', async () => {
        const { wrapper } = mountKitComponent(AEntityDelete, {
            entityId: 'abc',
            entityType: 'role',
            elementType: 'link',
            withPrompt: false,
        }, { 'DELETE /roles/:id': () => ({ data: { id: 'abc', name: 'admin' }, meta: {} }) });

        await wrapper.find('a').trigger('click');
        await flushPromises();

        expect(wrapper.emitted('deleted')).toHaveLength(1);
    });
});
