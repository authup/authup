/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import { SocketClientSymbol, injectStore, install } from '@authup/client-web-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { FakeRequest } from '@authup/core-http-kit/testing';
import type { EntityType } from '@authup/core-kit';
import { PermissionName, buildEntityChannelName } from '@authup/core-kit';
import { flushPromises, mount } from '@vue/test-utils';
import vuecs from '@vuecs/core';
import { createMemoryFilterStore } from '@vuecs/filters';
import installOverlays from '@vuecs/overlays';
import installTable from '@vuecs/table';
import installTree from '@vuecs/tree';
import { createPinia } from 'pinia';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { App, Component } from 'vue';
import {
    AClientsView,
    APermissionsView,
    APoliciesView,
    ARolesView,
    AUsersView,
    provideEntityCollectionViewStore,
} from '../../src/index.ts';

const REALM_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11';

const PATHS = [
    {
        id: 'global-forum',
        path: 'forum',
        realmId: null,
    },
    {
        id: 'realm-forum',
        path: 'forum',
        realmId: REALM_ID,
    },
    {
        id: 'global-forum-mods',
        path: 'forum/mods',
        realmId: null,
    },
];

const VIEWS : [string, Component, `${EntityType}`][] = [
    ['users', AUsersView, 'user'],
    ['clients', AClientsView, 'client'],
    ['roles', ARolesView, 'role'],
    ['permissions', APermissionsView, 'permission'],
    ['policies', APoliciesView, 'policy'],
];

const noop = () => undefined;

const page = (data: unknown[]) => ({
    data,
    meta: {
        total: data.length,
        limit: 50,
        offset: 0,
    },
});

const mounted : { unmount: () => void }[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }

    vi.restoreAllMocks();
});

async function mountView(
    prefix: string,
    component: Component,
    options: { path?: string, canReadPaths?: boolean } = {},
) {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx) => {
        if (options.canReadPaths === false && [ctx.name].flat().includes(PermissionName.PATH_READ)) {
            throw new Error('denied');
        }
    });

    const pinia = createPinia();
    const store = createMemoryFilterStore(options.path ? { path: options.path } : {});
    const urls : string[] = [];
    const listeners : Record<string, (event: unknown) => void> = {};
    const socket = {
        emit: noop,
        off: noop,
        on: (name: string, listener: (event: unknown) => void) => {
            listeners[name] = listener;
        },
    };

    let pathDelay : Promise<void> | undefined;
    const httpClient = createFakeClient({
        handlers: {
            'GET /paths': async (request: FakeRequest) => {
                urls.push(decodeURIComponent(request.url));

                await pathDelay;

                return page(PATHS);
            },
            [`GET /${prefix}`]: (request: FakeRequest) => {
                urls.push(decodeURIComponent(request.url));

                return page([
                    {
                        id: 'r1',
                        name: 'filed',
                        pathId: PATHS[2]!.id,
                        path: PATHS[2],
                    },
                    {
                        id: 'r2',
                        name: 'unfiled',
                        pathId: null,
                        path: null,
                    },
                ].map((row) => ({
                    ...row,
                    realmId: REALM_ID,
                    createdAt: '2026-01-01T00:00:00.000Z',
                    updatedAt: '2026-01-01T00:00:00.000Z',
                })));
            },
            '*': () => page([]),
        },
    });

    const wrapper = mount(component, {
        global: {
            stubs: { VCIcon: true },
            plugins: [
                pinia,
                [vuecs, {}],
                installOverlays,
                installTable,
                installTree,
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
                        app.provide(SocketClientSymbol, { connect: async () => socket });
                        provideEntityCollectionViewStore(store, app);
                        injectStore(pinia, app).realm = { id: REALM_ID, name: 'tenant' };
                    },
                },
            ],
        },
    });

    mounted.push(wrapper);

    await flushPromises();

    return {
        wrapper,
        store,
        listeners,
        delayPaths: (delay: Promise<void>) => {
            pathDelay = delay;
        },
        reads: (name: string) => urls.filter((url) => url.replace(/^\//, '').startsWith(name)),
    };
}

describe.each(VIEWS)('folders of the %s list', (prefix, component, type) => {
    it('should name the folder of each row', async () => {
        const { wrapper, reads } = await mountView(prefix, component, { canReadPaths: false });

        const index = wrapper.findAll('thead th').findIndex((cell) => cell.text() === 'Path');

        expect(index).toBeGreaterThan(-1);
        expect(wrapper.findAll('tbody tr').map((row) => row.findAll('td').at(index)!.text())).toEqual(['forum/mods', '']);
        expect(reads(prefix).at(-1)).toMatch(/include=path/);
    });

    it('should not keep the name of the previous folder once a live update refiled the row', async () => {
        const { wrapper, listeners } = await mountView(prefix, component);

        const index = wrapper.findAll('thead th').findIndex((cell) => cell.text() === 'Path');
        const cells = () => wrapper.findAll('tbody tr').map((row) => row.findAll('td').at(index)!.text());

        expect(cells()).toEqual(['forum/mods', '']);

        listeners[`${type}Updated`]!({
            data: {
                id: 'r1',
                name: 'renamed',
                realmId: REALM_ID,
                pathId: 'global-forum',
            },
            meta: { roomName: buildEntityChannelName(type) },
        });
        await flushPromises();

        expect(wrapper.text()).toContain('renamed');
        expect(cells()).toEqual(['', '']);
    });

    it('should offer global and realm folders as one tree and list by both once one is selected', async () => {
        const {
            wrapper,
            store,
            reads,
        } = await mountView(prefix, component);

        expect(reads('paths').at(-1)).toContain(`in(realmId,'${REALM_ID}',null)`);
        expect(wrapper.findAll('[role="treeitem"]').map((item) => item.text())).toEqual(['All paths', 'forum']);

        await wrapper.findAll('[role="treeitem"]')[1].trigger('click');
        await vi.waitFor(() => expect(reads(prefix).at(-1)).toContain('in(pathId,\'global-forum\',\'realm-forum\',\'global-forum-mods\')'));

        expect(store.values.value.path).toEqual('forum');
    });

    it('holds socket refreshes until the new folder resolves', async () => {
        const {
            store,
            listeners,
            reads,
            delayPaths,
        } = await mountView(prefix, component, { path: 'forum' });

        await vi.waitFor(() => expect(reads(prefix)).toHaveLength(1));

        const { promise, resolve } = Promise.withResolvers<void>();

        delayPaths(promise);
        store.set({ path: 'forum/mods' });
        await flushPromises();

        for (const event of ['Updated', 'Created']) {
            listeners[`${type}${event}`]!({
                data: { id: 'unseen', realmId: REALM_ID },
                meta: { roomName: buildEntityChannelName(type) },
            });
            await flushPromises();
        }

        expect(reads(prefix)).toHaveLength(1);

        resolve();
        await vi.waitFor(() => expect(reads(prefix)).toHaveLength(2));
        expect(reads(prefix)[1]).toContain('in(pathId,');
    });

    it('should hold the first load of a deep link until its folder is resolved', async () => {
        const { reads } = await mountView(prefix, component, { path: 'forum' });

        await vi.waitFor(() => expect(reads(prefix)).toHaveLength(1));

        expect(reads(prefix)[0]).toContain('in(pathId,');
    });

    it('should neither offer nor read folders without the permission to', async () => {
        const { wrapper, reads } = await mountView(prefix, component, { path: 'forum', canReadPaths: false });

        await vi.waitFor(() => expect(reads(prefix)).toHaveLength(1));

        expect(reads(prefix)[0]).not.toContain('in(pathId');
        expect(wrapper.find('[role="tree"]').exists()).toBe(false);
        expect(reads('paths')).toHaveLength(0);
    });
});
