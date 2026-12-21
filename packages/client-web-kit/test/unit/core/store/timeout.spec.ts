/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { Client, isClientErrorDueTimeout } from '@authup/core-http-kit';
import { describe, expect, it } from 'vitest';
import { createStore, createStoreDispatcher } from '../../../../src/core/store/index.ts';

describe('core/store (timeout)', () => {
    it('rejects a refresh the server never answers as a timeout and keeps the session', async () => {
        const store = createStore({
            httpClient: new Client({
                baseURL: 'http://authup.test',
                timeout: 20,
                // never answers, and gives up when the request is aborted
                transport: {
                    dispatch: (request) => new Promise<never>((_resolve, reject) => {
                        request.signal?.addEventListener('abort', () => reject(request.signal?.reason));
                    }),
                },
            }),
            dispatcher: createStoreDispatcher(),
        });

        store.refreshToken.value = 'rt-0';

        const error = await store.resolve().catch((e: unknown) => e);

        expect(isClientErrorDueTimeout(error)).toBe(true);
        expect(store.refreshToken.value).toEqual('rt-0');
    });
});
