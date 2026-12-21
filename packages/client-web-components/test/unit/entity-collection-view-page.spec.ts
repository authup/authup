/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { install } from '@authup/client-web-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import vuecs from '@vuecs/core';
import { flushPromises, mount } from '@vue/test-utils';
import type { FilterStore } from '@vuecs/filters';
import { createMemoryFilterStore } from '@vuecs/filters';
import { usePaginationState } from '@vuecs/pagination';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import type { Ref } from 'vue';
import {
    computed,
    defineComponent,
    h,
    ref,
    watch,
} from 'vue';
import { AEntityCollectionView } from '../../src/index.ts';
import type { EntityCollectionView } from '../../src/index.ts';

const noop = () => undefined;

type Load = { setup: true } | { pagination?: { offset?: number } };

/** A collection that records its loads: the setup load and every `load()`. */
function createCollection(loads: Load[]) {
    return defineComponent({
        props: {
            query: { type: Object, default: undefined },
            loadOnSetup: { type: Boolean, default: true },
        },
        setup(props, { expose }) {
            if (props.loadOnSetup) {
                loads.push({ setup: true });
            }

            expose({
                busy: false,
                load: (input: Load) => {
                    loads.push(input);

                    return Promise.resolve();
                },
            });

            return () => h('div');
        },
    });
}

function mountEntityCollectionView(options: {
    store: FilterStore,
    pending?: Ref<boolean>,
    query: () => Record<string, unknown>,
}) {
    const loads : Load[] = [];
    const pending = options.pending ?? ref(false);
    const pinia = createPinia();
    const pagination = usePaginationState(options.store, { limit: 10 });

    const view = {
        store: pagination.store,
        pagination,
        filter: { active: computed(() => false), reset: () => undefined },
        sort: ref([]),
        sorts: computed(() => ({})),
        multiSort: false,
        presentations: ['table', 'grid'],
        presentation: computed(() => options.store.values.value.presentation ?? 'table'),
        pending: computed(() => pending.value),
    } as unknown as EntityCollectionView<string>;

    const component = createCollection(loads);
    const query = computed(options.query);

    const wrapper = mount(AEntityCollectionView, {
        props: {
            view,
            component,
            query: query.value,
            placement: 'none',
        },
        global: {
            plugins: [
                pinia,
                [vuecs, {}],
                [{ install }, {
                    baseURL: 'http://fake.test',
                    httpClient: createFakeClient(),
                    pinia,
                    isServer: true,
                    translatorLocale: 'en',
                    cookieGet: noop,
                    cookieSet: noop,
                    cookieUnset: noop,
                }],
            ],
        },
    });

    watch(query, (value) => {
        void wrapper.setProps({ query: value });
    }, { flush: 'sync' });

    return { loads, view };
}

const offsets = (loads: Load[]) => loads.map((load) => ('setup' in load ? 'setup' : load.pagination?.offset));

describe('AEntityCollectionView page', () => {
    it('should load once a pending folder settles without changing the query', async () => {
        const pending = ref(true);
        const fixed = { filters: {} };
        const { loads } = mountEntityCollectionView({
            store: createMemoryFilterStore({ path: 'sales' }),
            pending,
            query: () => fixed,
        });

        await flushPromises();
        expect(loads).toHaveLength(0);

        pending.value = false;
        await flushPromises();

        expect(offsets(loads)).toEqual([0]);
    });

    it('should load the named page once a pending folder settles without changing the query', async () => {
        const pending = ref(true);
        const fixed = { filters: {} };
        const { loads } = mountEntityCollectionView({
            store: createMemoryFilterStore({ path: 'sales', page: '3' }),
            pending,
            query: () => fixed,
        });

        await flushPromises();

        pending.value = false;
        await flushPromises();

        expect(offsets(loads)).toEqual([20]);
    });

    it('should turn the page of a view whose query changes on every recompute', async () => {
        const store = createMemoryFilterStore({ expiring: 'true' });
        let tick = 0;
        const { loads } = mountEntityCollectionView({
            store,
            // like the expiring sessions: the time is taken on every recompute,
            // and a store write recomputes it
            query: () => {
                tick += 1;

                return { filters: { expiresAt: `${store.values.value.expiring}:${tick}` } };
            },
        });

        await flushPromises();

        store.set({ page: '2' });
        await flushPromises();

        expect(store.values.value.page).toEqual('2');
        expect(offsets(loads)).toEqual(['setup', 10]);
    });

    it('should list from the first page when the query changes outside the store', async () => {
        const store = createMemoryFilterStore({ page: '3' });
        // like the realm switcher: a query input that is no store key
        const realm = ref('master');
        const { loads } = mountEntityCollectionView({
            store,
            query: () => ({ filters: { realmId: realm.value } }),
        });

        await flushPromises();

        realm.value = 'other';
        await flushPromises();

        expect(store.values.value.page).toBeUndefined();
        expect(offsets(loads)).toEqual([20, 0]);
    });

    it('should list from the first page when the query changes outside the store after a presentation switch', async () => {
        const store = createMemoryFilterStore({ page: '3' });
        const realm = ref('master');
        const { loads } = mountEntityCollectionView({
            store,
            query: () => ({ filters: { realmId: realm.value } }),
        });

        await flushPromises();

        // the presentation is written to the store, but narrows nothing
        await store.set({ presentation: 'grid' });
        await flushPromises();

        realm.value = 'other';
        await flushPromises();

        expect(store.values.value.page).toBeUndefined();
        expect(offsets(loads)).toEqual([20, 0]);
    });

    it('should keep the page when a presentation switch rebuilds a time-dependent query', async () => {
        const store = createMemoryFilterStore({ page: '2' });
        let anchor = 0;
        // like the expiring-soon filter: reads the store and takes a new time
        const { loads } = mountEntityCollectionView({
            store,
            query: () => {
                void store.values.value;
                anchor += 1;

                return { filters: { expiresBefore: anchor } };
            },
        });

        await flushPromises();

        const before = loads.length;

        await store.set({ presentation: 'grid' });
        await flushPromises();

        expect(store.values.value.page).toEqual('2');
        expect(loads).toHaveLength(before);
    });

    it('should list from the first page when the query changes outside the store after a write it does not read', async () => {
        const store = createMemoryFilterStore({ page: '3' });
        const realm = ref('master');
        const { loads } = mountEntityCollectionView({
            store,
            query: () => {
                void store.values.value;

                return { filters: { realmId: realm.value } };
            },
        });

        await flushPromises();

        await store.set({ unread: 'x' });
        await flushPromises();

        realm.value = 'other';
        await flushPromises();

        expect(store.values.value.page).toBeUndefined();
        expect(offsets(loads)).toEqual([20, 0]);
    });

    it('should keep the page a navigation names once its folder resolves', async () => {
        const store = createMemoryFilterStore({ path: 'sales' });
        const pending = ref(false);
        const ids = ref(['a']);
        const { loads } = mountEntityCollectionView({
            store,
            pending,
            query: () => ({ filters: { path: store.values.value.path, ids: ids.value } }),
        });

        await flushPromises();

        // back / forward to another folder and its page: the write starts
        // a folder lookup
        store.set({ path: 'hr', page: '3' });
        pending.value = true;
        await flushPromises();

        // the lookup settles: a query change with no store write
        ids.value = ['b'];
        pending.value = false;
        await flushPromises();

        expect(store.values.value.page).toEqual('3');
        expect(offsets(loads)).toEqual(['setup', 20]);
    });

    it('should list from the first page when a filter changes', async () => {
        const store = createMemoryFilterStore({ page: '2' });
        const { loads, view } = mountEntityCollectionView({
            store,
            query: () => ({ filters: { active: store.values.value.active } }),
        });

        await flushPromises();

        // a filter write goes through the view's store, which clears the page
        await view.store.set({ active: 'false' });
        await flushPromises();

        expect(store.values.value.page).toBeUndefined();
        expect(offsets(loads)).toEqual([10, 0]);
    });
});
