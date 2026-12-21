/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import { injectStore, install } from '@authup/client-web-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import vuecs from '@vuecs/core';
import installOverlays from '@vuecs/overlays';
import installTable from '@vuecs/table';
import { flushPromises, mount } from '@vue/test-utils';
import type { FilterStore } from '@vuecs/filters';
import { createMemoryFilterStore } from '@vuecs/filters';
import { createPinia } from 'pinia';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { App, Slot } from 'vue';
import { h } from 'vue';
import {
    AEntityCollectionPresentationSwitch,
    AUsers,
    AUsersView,
    provideEntityCollectionViewStore,
} from '../../src/index.ts';

const noop = () => undefined;

function user(id: string) {
    return {
        id,
        name: id,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
    };
}

function mountView(store?: FilterStore, total: () => number = () => 35, slots: Record<string, Slot> = {}) {
    const urls : string[] = [];
    const pinia = createPinia();
    const httpClient = createFakeClient({
        handlers: {
            'GET /users': (request: { url: string }) => {
                const url = decodeURIComponent(request.url);

                urls.push(url);

                const count = total();

                return {
                    data: count === 0 ? [] : [user(url.includes('page[offset]=10') ? 'last' : 'alice')],
                    meta: {
                        total: count,
                        limit: 10,
                        offset: 0,
                    },
                };
            },
        },
    });

    // An embedding host: no router and no provided store, so the view keeps
    // its state in memory.
    const wrapper = mount(AUsersView, {
        slots,
        global: {
            stubs: { VCIcon: true },
            plugins: [
                pinia,
                [vuecs, {}],
                installOverlays,
                installTable,
                [{ install }, {
                    baseURL: 'http://fake.test',
                    httpClient,
                    pinia,
                    isServer: true,
                    translatorLocale: 'en',
                    cookieGet: noop,
                    cookieSet: noop,
                    cookieUnset: noop,
                }],
                ...(store ?
                    [{ install: (app: App) => provideEntityCollectionViewStore(store, app) }] :
                    []),
            ],
        },
    });

    return { wrapper, urls };
}

describe('AUsersView', () => {
    it('shows no results for a stored search and the empty collection message after clearing it', async () => {
        const store = createMemoryFilterStore({ q: 'needle', in: 'name' });
        const { wrapper } = mountView(store, () => 0);

        await flushPromises();

        expect(wrapper.get('.vc-list-no-more').text()).toContain('No results');
        expect(wrapper.get('.vc-list-no-more').text()).not.toContain('No more');

        store.set({ q: '' });
        await flushPromises();

        expect(wrapper.get('.vc-list-no-more').text()).toContain('No more');
        expect(wrapper.get('.vc-list-no-more').text()).not.toContain('No results');
        expect(store.values.value.in).toBe('name');

        store.set({ active: 'false' });
        await flushPromises();

        expect(wrapper.get('.vc-list-no-more').text()).toContain('No results');
    });

    it('should list and filter without a router', async () => {
        const { wrapper, urls } = mountView();

        await flushPromises();

        expect(wrapper.text()).toContain('alice');
        expect(urls).toHaveLength(1);

        await wrapper.get('[role="radio"][value="false"]').trigger('click');
        await flushPromises();

        expect(urls).toHaveLength(2);
        expect(urls[1]).toContain('active');
    });
});

describe('entity view body slot', () => {
    it('should draw the page in place of the table, and still page it', async () => {
        const store = createMemoryFilterStore();
        const { wrapper, urls } = mountView(store, () => 35, {
            body: ({ data, view }) => [h('ul', {
                'data-body': '',
                'data-sort': view.sort.value.map((entry: { key: string }) => entry.key).join(','),
            }, data.map((row: { name: string }) => h('li', row.name)))],
        });

        await flushPromises();

        expect(wrapper.find('table').exists()).toBe(false);
        expect(wrapper.get('[data-body]').text()).toBe('alice');
        // the embedder draws the page, so there is nothing to switch
        expect(wrapper.find('[data-presentation]').exists()).toBe(false);
        expect(wrapper.get('[data-body]').attributes('data-sort')).toBe('');

        store.set({ sort: 'name' });
        await flushPromises();

        expect(wrapper.get('[data-body]').attributes('data-sort')).toBe('name');

        store.set({ page: '2' });
        await flushPromises();

        expect(urls.at(-1)).toContain('page[offset]=10');
        expect(wrapper.get('[data-body]').text()).toBe('last');
    });

    it('should draw the table without one', async () => {
        const { wrapper } = mountView();

        await flushPromises();

        expect(wrapper.find('table').exists()).toBe(true);
        expect(wrapper.find('[data-body]').exists()).toBe(false);
    });
});

describe('entity collection view presentation', () => {
    it('should switch to the grid, store it and keep the page', async () => {
        const store = createMemoryFilterStore({ page: '2' });
        const { wrapper } = mountView(store);

        await flushPromises();

        expect(wrapper.find('table').exists()).toBe(true);
        expect(wrapper.get('[data-presentation="table"]').attributes('aria-pressed')).toBe('true');

        await wrapper.get('[data-presentation="grid"]').trigger('click');
        await flushPromises();

        expect(store.values.value.presentation).toBe('grid');
        expect(store.values.value.page).toBe('2');
        expect(wrapper.find('table').exists()).toBe(false);
        expect(wrapper.get('[data-entity-grid]').text()).toContain('last');
        expect(wrapper.get('[data-presentation="grid"]').attributes('aria-pressed')).toBe('true');
        expect(wrapper.find('[data-sort-indicators]').exists()).toBe(true);
    });

    it('should draw the grid a stored view names, and drop the key for the default', async () => {
        const store = createMemoryFilterStore({ presentation: 'grid' });
        const { wrapper } = mountView(store);

        await flushPromises();

        expect(wrapper.find('[data-entity-grid]').exists()).toBe(true);

        await wrapper.get('[data-presentation="table"]').trigger('click');
        await flushPromises();

        expect(store.values.value.presentation).toBeUndefined();
        expect(wrapper.find('table').exists()).toBe(true);
    });

    it('should replace its own switch with one placed in the header', async () => {
        const store = createMemoryFilterStore();
        const { wrapper } = mountView(store, () => 35, { header: () => [h('div', { 'data-placed': '' }, [h(AEntityCollectionPresentationSwitch)])] });

        await flushPromises();

        expect(wrapper.findAll('[data-presentation="grid"]')).toHaveLength(1);
        expect(wrapper.find('[data-placed] [data-presentation="grid"]').exists()).toBe(true);

        await wrapper.get('[data-placed] [data-presentation="grid"]').trigger('click');
        await flushPromises();

        expect(store.values.value.presentation).toBe('grid');
        expect(wrapper.find('[data-entity-grid]').exists()).toBe(true);
    });

    it('should ignore a stored view the collection does not offer', async () => {
        const { wrapper } = mountView(createMemoryFilterStore({ presentation: 'kanban' }));

        await flushPromises();

        expect(wrapper.find('table').exists()).toBe(true);
    });
});

describe('entity view page', () => {
    it('should load the page the store names first, and only it', async () => {
        const { urls } = mountView(createMemoryFilterStore({ page: '3' }));

        await flushPromises();

        expect(urls).toHaveLength(1);
        expect(urls[0]).toContain('page[offset]=20');
    });

    it('should write a footer page change to the store and load it', async () => {
        const store = createMemoryFilterStore();
        const { wrapper, urls } = mountView(store);

        await flushPromises();

        const two = wrapper.findAll('nav button').find((button) => button.text() === '2');

        await two!.trigger('click');
        await flushPromises();

        expect(store.values.value.page).toEqual('2');
        expect(urls).toHaveLength(2);
        expect(urls[1]).toContain('page[offset]=10');
    });

    it('should load a page written from outside, e.g. back navigation', async () => {
        const store = createMemoryFilterStore({ page: '2' });
        const { urls } = mountView(store);

        await flushPromises();

        store.set({ page: '' });
        await flushPromises();

        expect(urls).toHaveLength(2);
        expect(urls[1]).not.toContain('page[offset]=10');
    });

    it('should drop the page when a filter changes', async () => {
        const store = createMemoryFilterStore({ page: '2' });
        const { wrapper, urls } = mountView(store);

        await flushPromises();

        await wrapper.get('[role="radio"][value="false"]').trigger('click');
        await flushPromises();

        expect(store.values.value.page).toBeUndefined();
        expect(urls).toHaveLength(2);
        expect(urls[1]).toContain('active');
        expect(urls[1]).not.toContain('page[offset]=10');
    });
});

describe('entity view page clamp', () => {
    it('should load the new last page once deleting the only row of the last page emptied it', async () => {
        let total = 11;
        const store = createMemoryFilterStore({ page: '2' });
        const { wrapper, urls } = mountView(store, () => total);

        await flushPromises();

        expect(urls).toHaveLength(1);
        expect(urls[0]).toContain('page[offset]=10');

        total = 10;
        (wrapper.findComponent(AUsers).vm as unknown as { handleDeleted: (entity: unknown) => void })
            .handleDeleted(user('last'));
        await flushPromises();

        expect(urls).toHaveLength(2);
        expect(urls[1]).not.toContain('page[offset]=10');
        expect(store.values.value.page).toBeUndefined();
    });

    it('should load the new last page once a refresh shrank the list', async () => {
        let total = 11;
        const store = createMemoryFilterStore({ page: '2' });
        const { wrapper, urls } = mountView(store, () => total);

        await flushPromises();

        total = 5;
        await (wrapper.findComponent(AUsers).vm as unknown as { load: () => Promise<void> }).load();
        await flushPromises();

        // the refresh itself, then one correction
        expect(urls).toHaveLength(3);
        expect(urls[2]).not.toContain('page[offset]=10');
        expect(store.values.value.page).toBeUndefined();
    });
});

describe('entity view page clamp over a folder scope', () => {
    const REALM_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
    const FOLDERS : Record<string, { id: string, total: number }> = {
        small: { id: '1a2b3c4d-0000-4000-8000-000000000001', total: 11 },
        big: { id: '1a2b3c4d-0000-4000-8000-000000000002', total: 35 },
    };

    afterEach(() => {
        vi.restoreAllMocks();
    });

    async function mountFolderView(fail: () => boolean = () => false) {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockResolvedValue(undefined);
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluate').mockResolvedValue(undefined);

        const urls : string[] = [];
        const pinia = createPinia();
        const httpClient = createFakeClient({
            handlers: {
                'GET /paths': (request: { url: string }) => {
                    const url = decodeURIComponent(request.url);
                    const data = Object.entries(FOLDERS)
                        .filter(([path]) => !url.includes('startsWith') || url.includes(`'${path}`))
                        .map(([path, folder]) => ({
                            id: folder.id,
                            path,
                            realmId: REALM_ID,
                        }));

                    return { data, meta: { total: data.length } };
                },
                'GET /users': (request: { url: string }) => {
                    const url = decodeURIComponent(request.url);
                    const folder = Object.values(FOLDERS).find((entry) => url.includes(entry.id));

                    urls.push(url);

                    if (folder === FOLDERS.big && fail()) {
                        throw new Error('unavailable');
                    }

                    return {
                        data: [user('alice')],
                        meta: {
                            total: folder ? folder.total : 0,
                            limit: 10,
                            offset: Number(/page\[offset]=(\d+)/.exec(url)?.[1] ?? 0),
                        },
                    };
                },
            },
        });
        const store = createMemoryFilterStore({ path: 'small', page: '2' });

        mount(AUsersView, {
            global: {
                stubs: { VCIcon: true },
                plugins: [
                    pinia,
                    [vuecs, {}],
                    installOverlays,
                    installTable,
                    [{ install }, {
                        baseURL: 'http://fake.test',
                        httpClient,
                        pinia,
                        isServer: true,
                        translatorLocale: 'en',
                        cookieGet: noop,
                        cookieSet: noop,
                        cookieUnset: noop,
                    }],
                    {
                        install: (app: App) => {
                            injectStore(pinia, app).setRealmManagement({ id: REALM_ID, name: 'other' });
                            provideEntityCollectionViewStore(store, app);
                        },
                    },
                ],
            },
        });

        await vi.waitFor(() => expect(urls.at(-1)).toContain(FOLDERS.small!.id));
        await flushPromises();

        expect(urls.at(-1)).toContain('page[offset]=10');

        return {
            store,
            urls,
            bigURLs: () => urls.filter((url) => url.includes(FOLDERS.big!.id)),
        };
    }

    // page 3 lies past the old folder's 11 rows but within the new one's 35;
    // page 5 lies past both, so it is clamped once, against the new total
    it.each([
        ['3', '3', 20, 1],
        ['5', '4', 30, 2],
    ])('should clamp page %s against the folder it navigates to, not the one it leaves', async (page, expected, offset, requests) => {
        const {
            store, 
            urls, 
            bigURLs, 
        } = await mountFolderView();

        // back / forward: another folder and its page in one navigation
        store.set({ path: 'big', page });

        await vi.waitFor(() => expect(urls.at(-1)).toContain(FOLDERS.big!.id));
        await flushPromises();

        expect(store.values.value.page).toEqual(expected);
        expect(urls.at(-1)).toContain(`page[offset]=${offset}`);
        expect(bigURLs()).toHaveLength(requests);
    });

    // A failed load leaves the previous folder's total in place, which says
    // nothing about the new folder.
    it('should not clamp against the old total when the new folder fails to load', async () => {
        let failing = true;
        const { store, bigURLs } = await mountFolderView(() => failing);

        store.set({ path: 'big', page: '3' });

        await vi.waitFor(() => expect(bigURLs()).toHaveLength(1));
        await flushPromises();

        expect(store.values.value.page).toEqual('3');
        expect(bigURLs()).toHaveLength(1);

        // a retry that succeeds clamps against the folder's real total
        failing = false;
        store.set({ page: '5' });

        await vi.waitFor(() => expect(bigURLs().at(-1)).toContain('page[offset]=30'));
        await flushPromises();

        expect(store.values.value.page).toEqual('4');
        expect(bigURLs().map((url) => /page\[offset]=(\d+)/.exec(url)?.[1])).toEqual(['20', '40', '30']);
    });
});

describe('entity view sort indicator', () => {
    it('should number the sort keys of a multi-sort view by precedence', async () => {
        const { wrapper } = mountView(createMemoryFilterStore({ sort: '-createdAt,name' }));

        await flushPromises();

        const indicators = wrapper.findAll('th [data-sort]')
            .map((element) => element.text());

        // header order: name, createdAt
        expect(indicators).toEqual(['↑2', '↓1']);
    });
});

describe('entity view sort chip bar', () => {
    const chips = (wrapper: ReturnType<typeof mountView>['wrapper']) => wrapper
        .findAll('[data-sort-indicators] [data-sort-key]')
        .map((chip) => chip.attributes('data-sort-key'));

    it('should add a sort key from the bar', async () => {
        const store = createMemoryFilterStore();
        const { wrapper, urls } = mountView(store);

        await flushPromises();

        expect(chips(wrapper)).toEqual([]);

        await wrapper.get('[data-sort-indicators] select').setValue('name');
        await flushPromises();

        expect(store.values.value.sort).toEqual('name');
        expect(chips(wrapper)).toEqual(['name']);
        expect(urls.at(-1)).toContain('sort=name');
    });

    it('should drop a key but never the last one', async () => {
        const store = createMemoryFilterStore({ sort: 'name,-createdAt' });
        const { wrapper } = mountView(store);

        await flushPromises();

        expect(chips(wrapper)).toEqual(['name', 'createdAt']);
        // must sort: there is no clear-all
        expect(wrapper.findAll('[data-sort-indicators] > button')).toHaveLength(0);

        await wrapper.get('[data-sort-key="name"] button[aria-label]').trigger('click');
        await flushPromises();

        expect(store.values.value.sort).toEqual('-createdAt');
        expect(chips(wrapper)).toEqual(['createdAt']);

        const remove = wrapper.get('[data-sort-key="createdAt"] button[aria-label]');

        expect(remove.classes()).toContain('hidden');

        await remove.trigger('click');
        await flushPromises();

        expect(store.values.value.sort).toEqual('-createdAt');
    });
});
