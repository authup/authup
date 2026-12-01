/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { injectStore, install } from '@authup/client-web-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { FakeHandlerMap, FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import type { Ref } from 'vue';
import { defineComponent, h, ref } from 'vue';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { PerformerSearchResult } from '../../../../src/index.ts';
import { PERFORMER_SEARCH_DEBOUNCE, usePerformerSearchOptions } from '../../../../src/index.ts';

const noop = () => undefined;

const REALM_A = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const REALM_B = '4e8f1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b';
const ALICE_ID = '1c6d9f4e-2e3b-4d7c-8f80-9b0c1d2e3f40';
const BOB_ID = '2d7e0a5f-3f4c-4e8d-9a91-0c1d2e3f4051';

type Context = {
    type: Ref<'user' | 'client' | undefined>,
    term: Ref<string>,
    selected: Ref<string | undefined>,
};

function page<T>(data: T[]) {
    return {
        data,
        meta: {
            total: data.length,
            limit: 50,
            offset: 0,
        },
    };
}

function mountSearch(handlers: FakeHandlerMap, initial: Partial<{
    type: 'user' | 'client',
    term: string,
    selected: string
}> = {}) {
    const pinia = createPinia();
    const httpClient = createFakeClient({ handlers: { '*': () => page([]), ...handlers } });
    const context : Context = {
        type: ref(initial.type ?? 'user'),
        term: ref(initial.term ?? ''),
        selected: ref(initial.selected),
    };

    let result : PerformerSearchResult | undefined;

    mount(defineComponent({
        setup() {
            result = usePerformerSearchOptions(context);

            return () => h('div');
        },
    }), {
        global: {
            plugins: [
                pinia,
                [{ install }, {
                    baseURL: 'http://fake.test',
                    httpClient,
                    pinia,
                    isServer: true,
                    cookieGet: noop,
                    cookieSet: noop,
                    cookieUnset: noop,
                }],
                {
                    install: (app: Parameters<typeof injectStore>[1]) => {
                        injectStore(pinia, app).setRealmManagement({ id: REALM_A, name: 'a' });
                    },
                },
            ],
        },
    });

    return {
        context,
        result: result!,
        urls: (prefix: string) => httpClient.requests
            .map((request: FakeRequest) => decodeURIComponent(request.url))
            .filter((url) => url.startsWith(prefix)),
    };
}

async function settle() {
    await vi.advanceTimersByTimeAsync(PERFORMER_SEARCH_DEBOUNCE + 10);
    await flushPromises();
}

describe('src/composables/filter-options -> usePerformerSearchOptions', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('should query users without a realm filter', async () => {
        const { urls } = mountSearch({ 'GET /users': () => page([]) });

        await settle();

        const url = urls('users').at(-1)!;

        expect(url).not.toContain('realmId');
        expect(url).toContain('limit]=50');
        expect(url).toContain('sort=name');
    });

    it('should search users by name after the term settles', async () => {
        const { context, urls } = mountSearch({ 'GET /users': () => page([]) });

        await settle();

        context.term.value = 'ali';
        await flushPromises();
        expect(urls('users')).toHaveLength(1);

        await settle();

        expect(urls('users')).toHaveLength(2);
        expect(urls('users').at(-1)!).toContain('name');
        expect(urls('users').at(-1)!).toContain('ali');
    });

    it('should query clients for the client type', async () => {
        const { urls } = mountSearch({ 'GET /clients': () => page([]) }, { type: 'client' });

        await settle();

        expect(urls('clients')).toHaveLength(1);
        expect(urls('users')).toHaveLength(0);
    });

    it('should offer a user of another realm than the managed one with a realm hint', async () => {
        const { result } = mountSearch({
            'GET /users': () => page([
                {
                    id: ALICE_ID,
                    name: 'alice',
                    displayName: 'Alice',
                    realmId: REALM_A,
                },
                {
                    id: BOB_ID,
                    name: 'bob',
                    displayName: null,
                    realmId: REALM_B,
                },
            ]),
            'GET /realms': () => page([{ id: REALM_B, name: 'beta' }]),
        });

        await settle();

        expect(result.options.value).toEqual([
            { value: ALICE_ID, label: 'Alice' },
            { value: BOB_ID, label: 'bob (beta)' },
        ]);
    });

    it('should hint the realm id when the realm name is unreadable', async () => {
        const { result } = mountSearch({
            'GET /users': () => page([{
                id: BOB_ID,
                name: 'bob',
                realmId: REALM_B,
            }]),
            'GET /realms': () => {
                throw new Error('forbidden');
            },
        });

        await settle();

        expect(result.options.value).toEqual([{ value: BOB_ID, label: `bob (${REALM_B})` }]);
    });

    it('should keep the preselected performer when it is not among the matches', async () => {
        const { result, urls } = mountSearch({
            'GET /users': () => page([{
                id: ALICE_ID,
                name: 'alice',
                realmId: REALM_A,
            }]),
            'GET /users/:id': () => ({
                data: {
                    id: BOB_ID,
                    name: 'bob',
                    displayName: 'Bob',
                    realmId: REALM_A,
                },
                meta: {},
            }),
        }, { selected: BOB_ID });

        await settle();

        expect(result.options.value).toEqual([
            { value: BOB_ID, label: 'Bob' },
            { value: ALICE_ID, label: 'alice' },
        ]);
        expect(urls(`users/${BOB_ID}`)).toHaveLength(1);
    });

    it('should not fetch the preselected performer again once resolved', async () => {
        const { context, urls } = mountSearch({
            'GET /users': () => page([]),
            'GET /users/:id': () => ({
                data: {
                    id: BOB_ID,
                    name: 'bob',
                    realmId: REALM_A,
                },
                meta: {},
            }),
        }, { selected: BOB_ID });

        await settle();

        context.term.value = 'x';
        await settle();

        expect(urls(`users/${BOB_ID}`)).toHaveLength(1);
    });

    it('should fall back to the id when the preselected performer is unreadable', async () => {
        const { result } = mountSearch({
            'GET /users': () => page([]),
            'GET /users/:id': () => {
                throw new Error('not found');
            },
        }, { selected: BOB_ID });

        await settle();

        expect(result.options.value).toEqual([{ value: BOB_ID, label: BOB_ID }]);
    });

    it('should ignore a stale response', async () => {
        const pending = new Map<string, (value: unknown) => void>();
        const { context, result } = mountSearch({
            'GET /users': (request: FakeRequest) => new Promise((resolve) => {
                pending.set(decodeURIComponent(request.url).includes('second') ? 'second' : 'first', resolve);
            }),
        }, { term: 'first' });

        await settle();

        context.term.value = 'second';
        await settle();

        pending.get('second')!(page([{
            id: BOB_ID,
            name: 'second',
            realmId: REALM_A,
        }]));
        await flushPromises();

        pending.get('first')!(page([{
            id: ALICE_ID,
            name: 'first',
            realmId: REALM_A,
        }]));
        await flushPromises();

        expect(result.options.value).toEqual([{ value: BOB_ID, label: 'second' }]);
    });

    it('should offer nothing without a type', async () => {
        const {
            context,
            result,
            urls,
        } = mountSearch({ 'GET /users': () => page([{ id: ALICE_ID, name: 'alice' }]) });

        await settle();
        expect(result.options.value).toHaveLength(1);

        context.type.value = undefined;
        await settle();

        expect(result.options.value).toEqual([]);
        expect(urls('users')).toHaveLength(1);
    });
});
