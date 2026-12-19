/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityDefaultEventName, buildEntityChannelName } from '@authup/core-kit';
import type { Role } from '@authup/core-kit';
import { buildEventFullName } from '@authup/core-realtime-kit';
import type { FakeRequest } from '@authup/core-http-kit/testing';
import { contains } from '@rapiq/core';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, provide } from 'vue';
import type { EntityCollectionManager } from '../../../../src/components/utility/index.ts';
import {
    defineEntityCollectionManager,
    defineEntityCollectionVEmitOptions,
    defineEntityCollectionVProps,
} from '../../../../src/components/utility/index.ts';
import type { EntityListQueryInput } from '@authup/client-web-kit';
import { SocketClientSymbol } from '@authup/client-web-kit';
import { mountKitComponent } from '../../../utils/index.ts';

type SocketListener = (event: unknown) => void;

function createCollection(
    capture: (manager: EntityCollectionManager<Role>) => void,
    options: { loadAll?: boolean } = {},
) {
    return defineComponent({
        props: defineEntityCollectionVProps<Role>(),
        emits: defineEntityCollectionVEmitOptions<Role>(),
        setup(props, setup) {
            const manager = defineEntityCollectionManager<'role'>({
                type: 'role',
                props,
                setup,
                loadAll: options.loadAll,
            });

            capture(manager);

            return () => manager.render();
        },
    });
}

function respond(rows: Partial<Role>[]) {
    return {
        data: rows,
        meta: {
            total: rows.length,
            limit: 10,
            offset: 0,
        },
    };
}

function servePages(pages: (offset: number) => Partial<Role>[], total: number, offsets: number[]) {
    return (req: FakeRequest) => {
        const url = new URL(req.url, 'http://fake.test');
        const limit = Number(url.searchParams.get('page[limit]') ?? 10);
        const offset = Number(url.searchParams.get('page[offset]') ?? 0);

        offsets.push(offset);

        return {
            data: pages(offset),
            meta: {
                total, 
                limit, 
                offset, 
            },
        };
    };
}

function rangeOfRoles(from: number, to: number) : Partial<Role>[] {
    const rows : Partial<Role>[] = [];

    for (let i = from; i < to; i++) {
        rows.push({ id: `role-${i}`, name: `role-${i}` });
    }

    return rows;
}

describe('defineEntityCollectionManager (data source)', () => {
    it('renders in-place edits to a loaded row', async () => {
        let manager : EntityCollectionManager<Role> | undefined;
        const { wrapper } = mountKitComponent(
            createCollection((value) => {
                manager = value; 
            }),
            {},
            { 'GET /roles': () => respond([{ id: 'role-1', name: 'original' }]) },
        );

        await flushPromises();
        expect(wrapper.text()).toContain('original');

        const row = manager!.data.value[0];

        row.name = 'edited';
        await flushPromises();

        expect(wrapper.text()).toContain('edited');
        expect(wrapper.text()).not.toContain('original');
    });

    it('updates a row already held by a consumer', async () => {
        let manager : EntityCollectionManager<Role> | undefined;
        const { wrapper } = mountKitComponent(
            createCollection((value) => {
                manager = value; 
            }),
            {},
            { 'GET /roles': () => respond([{ id: 'role-1', name: 'original' }]) },
        );

        await flushPromises();

        const row = manager!.data.value[0];

        manager!.handleUpdated({ ...row, name: 'updated' });
        await flushPromises();

        expect(row.name).toEqual('updated');
        expect(manager!.data.value[0]).toBe(row);
        expect(wrapper.text()).toContain('updated');
    });

    it('a loadAll refresh walks from the first page again', async () => {
        let manager : EntityCollectionManager<Role> | undefined;
        const offsets : number[] = [];

        const { wrapper } = mountKitComponent(
            createCollection((value) => {
                manager = value; 
            }, { loadAll: true }),
            { loadOnSetup: false },
            {
                'GET /roles': servePages(
                    (offset) => rangeOfRoles(offset, Math.min(offset + 10, 25)),
                    25,
                    offsets,
                ),
            },
        );

        await (wrapper.vm as any).load();
        await flushPromises();
        expect(manager?.data.value).toHaveLength(25);

        offsets.length = 0;
        await (wrapper.vm as any).load({ sorts: { name: 'ASC' } });
        await flushPromises();

        expect(offsets[0]).toEqual(0);
        expect(manager?.data.value).toHaveLength(25);
        expect(manager?.meta.value.pagination?.offset).toEqual(0);
    });

    it('a loadAll walk drops a row a shifted page repeats', async () => {
        let manager : EntityCollectionManager<Role> | undefined;
        const offsets : number[] = [];

        const { wrapper } = mountKitComponent(
            createCollection((value) => {
                manager = value; 
            }, { loadAll: true }),
            { loadOnSetup: false },
            {
                // A row inserted between the two requests shifts the second
                // page back by one, so it repeats role-9.
                'GET /roles': servePages(
                    (offset) => (offset === 0 ? rangeOfRoles(0, 10) : rangeOfRoles(9, 19)),
                    20,
                    offsets,
                ),
            },
        );

        await (wrapper.vm as any).load();
        await flushPromises();

        expect(manager?.data.value.map((row) => row.id)).toEqual(
            rangeOfRoles(0, 19).map((row) => row.id),
        );
    });

    it('a load issued while a search is in flight keeps the search', async () => {
        const filters : (string | null)[] = [];
        const { promise: blocked, resolve: release } = Promise.withResolvers<void>();

        const { wrapper } = mountKitComponent(
            createCollection(() => undefined),
            { loadOnSetup: false },
            {
                'GET /roles': async (req: FakeRequest) => {
                    const url = new URL(req.url, 'http://fake.test');

                    filters.push(url.searchParams.get('filter'));

                    if (filters.length === 1) {
                        await blocked;
                    }

                    return respond([{ id: 'role', name: 'role' }]);
                },
            },
        );

        const search = (wrapper.vm as any).load({ filters: { name: 'needle' } });

        await flushPromises();

        const sort = (wrapper.vm as any).load({ sorts: { name: 'ASC' } });

        await flushPromises();

        release();
        await Promise.all([search, sort]);

        expect(filters).toHaveLength(2);
        expect(filters[1]).toContain('needle');
    });

    it('a load issued while another is in flight supersedes it', async () => {
        let manager : EntityCollectionManager<Role> | undefined;

        const { promise: blocked, resolve: release } = Promise.withResolvers<void>();

        const { wrapper } = mountKitComponent(
            createCollection((value) => {
                manager = value; 
            }),
            { loadOnSetup: false },
            {
                'GET /roles': async (req: FakeRequest) => {
                    const url = new URL(req.url, 'http://fake.test');

                    if (url.searchParams.get('page[offset]') === '20') {
                        await blocked;

                        return respond([{ id: 'stale', name: 'stale' }]);
                    }

                    return respond([{ id: 'latest', name: 'latest' }]);
                },
            },
        );

        const first = (wrapper.vm as any).load({ pagination: { offset: 20 } });

        await flushPromises();

        const second = (wrapper.vm as any).load({ pagination: { offset: 0 } });

        await flushPromises();

        expect(manager?.busy.value).toBe(true);

        release();
        await Promise.all([first, second]);
        await flushPromises();

        expect(manager?.busy.value).toBe(false);
        expect(manager?.data.value.map((row) => row.id)).toEqual(['latest']);
        expect(manager?.meta.value.pagination?.offset).toEqual(0);
    });

    it('a superseded load still running leaves the list out of its loading state', async () => {
        let manager : EntityCollectionManager<Role> | undefined;

        const { promise: blocked, resolve: release } = Promise.withResolvers<void>();

        const { wrapper } = mountKitComponent(
            createCollection((value) => {
                manager = value;
            }),
            { loadOnSetup: false },
            {
                'GET /roles': async (req: FakeRequest) => {
                    const url = new URL(req.url, 'http://fake.test');

                    if (url.searchParams.get('page[offset]') === '20') {
                        await blocked;

                        return respond([{ id: 'stale', name: 'stale' }]);
                    }

                    return respond([{ id: 'latest', name: 'latest' }]);
                },
            },
        );

        const first = (wrapper.vm as any).load({ pagination: { offset: 20 } });

        await flushPromises();

        expect(manager?.loading.value).toBe(true);

        const second = (wrapper.vm as any).load({ pagination: { offset: 0 } });

        await second;
        await flushPromises();

        expect(manager?.busy.value).toBe(true);
        expect(manager?.loading.value).toBe(false);
        expect(manager?.meta.value.busy).toBe(false);
        expect(wrapper.find('.vc-list-loading').exists()).toBe(false);
        expect(wrapper.text()).toContain('latest');

        release();
        await first;
        await flushPromises();

        expect(manager?.busy.value).toBe(false);
        expect(manager?.data.value.map((row) => row.id)).toEqual(['latest']);
    });

    it('renders the empty state with its noResults variant while a search is active', async () => {
        const { wrapper } = mountKitComponent(
            createCollection(() => undefined),
            { noMore: { content: 'nothing here' } },
            { 'GET /roles': () => respond([]) },
        );

        await flushPromises();

        const empty = wrapper.find('.vc-list-no-more');

        expect(empty.exists()).toBe(true);
        expect(empty.text()).toContain('nothing here');
        expect(empty.find('button').exists()).toBe(false);

        await (wrapper.vm as any).load({ filters: { name: 'needle' } });
        await flushPromises();

        expect(wrapper.find('.vc-list-no-more').text()).not.toContain('nothing here');
        expect(wrapper.find('.vc-list-no-more').text()).toContain('Try adjusting your search or filters.');
        expect(wrapper.find('.vc-list-no-more h3').exists()).toBe(true);
        expect(wrapper.find('.vc-list-no-more button').exists()).toBe(false);
    });

    it('a socket insert adjusts the total', async () => {
        let manager : EntityCollectionManager<Role> | undefined;
        const listeners : Record<string, SocketListener> = {};

        const socket = {
            emit: () => undefined,
            on: (event: string, listener: SocketListener) => {
                listeners[event] = listener;
            },
            off: () => undefined,
        };

        const Collection = createCollection((value) => {
            manager = value; 
        });
        const Host = defineComponent({
            setup() {
                provide(SocketClientSymbol, { connect: async () => socket });

                return () => h(Collection);
            },
        });

        mountKitComponent(Host, {}, { 'GET /roles': () => respond([{ id: 'role-1', name: 'admin' }]) });
        await flushPromises();

        expect(manager?.total.value).toEqual(1);

        const created = listeners[buildEventFullName('role', EntityDefaultEventName.CREATED)];

        expect(created).toBeDefined();

        const event = {
            data: { id: 'role-2', name: 'member' },
            meta: { roomName: buildEntityChannelName('role') },
        };

        created(event);
        // a replayed event inserts nothing and leaves the total alone
        created(event);

        expect(manager?.data.value.map((row) => row.id)).toEqual(['role-1', 'role-2']);
        expect(manager?.total.value).toEqual(2);
        expect(manager?.meta.value.total).toEqual(2);
    });

    // A view with a locked filter cannot check a socket insert against it,
    // so it turns realtime off and must not subscribe at all.
    it('subscribes to no socket events with realtime off', async () => {
        const listeners : Record<string, SocketListener> = {};
        const socket = {
            emit: () => undefined,
            on: (event: string, listener: SocketListener) => {
                listeners[event] = listener;
            },
            off: () => undefined,
        };

        const Collection = createCollection(() => undefined);
        const Host = defineComponent({
            setup() {
                provide(SocketClientSymbol, { connect: async () => socket });

                return () => h(Collection, { realtime: false });
            },
        });

        mountKitComponent(Host, {}, { 'GET /roles': () => respond([{ id: 'role-1', name: 'admin' }]) });
        await flushPromises();

        expect(listeners).toEqual({});
    });

    // A full page keeps its rows: the new one is counted, not appended past
    // the limit.
    it('a socket insert on a full page counts the row without holding it', async () => {
        let manager : EntityCollectionManager<Role> | undefined;
        const listeners : Record<string, SocketListener> = {};
        const socket = {
            emit: () => undefined,
            on: (event: string, listener: SocketListener) => {
                listeners[event] = listener;
            },
            off: () => undefined,
        };

        const Collection = createCollection((value) => {
            manager = value;
        });
        const Host = defineComponent({
            setup() {
                provide(SocketClientSymbol, { connect: async () => socket });

                return () => h(Collection);
            },
        });

        mountKitComponent(Host, {}, { 'GET /roles': () => respond(rangeOfRoles(0, 10)) });
        await flushPromises();

        listeners[buildEventFullName('role', EntityDefaultEventName.CREATED)]({
            data: { id: 'role-new', name: 'new' },
            meta: { roomName: buildEntityChannelName('role') },
        });

        expect(manager?.data.value).toHaveLength(10);
        expect(manager?.data.value.some((row) => row.id === 'role-new')).toBe(false);
        expect(manager?.total.value).toEqual(11);
    });

    async function mountSocketList(
        getRoles: (req: FakeRequest) => Promise<ReturnType<typeof respond>>,
        query: EntityListQueryInput<Role> = {},
    ) {
        let manager : EntityCollectionManager<Role> | undefined;
        const listeners : Record<string, SocketListener> = {};
        const socket = {
            emit: () => undefined,
            on: (event: string, listener: SocketListener) => {
                listeners[event] = listener;
            },
            off: () => undefined,
        };

        const Collection = createCollection((value) => {
            manager = value;
        });
        const Host = defineComponent({
            setup() {
                provide(SocketClientSymbol, { connect: async () => socket });

                return () => h(Collection, { query });
            },
        });

        mountKitComponent(Host, {}, { 'GET /roles': getRoles });
        await flushPromises();

        const insert = async (data: Partial<Role>) => {
            listeners[buildEventFullName('role', EntityDefaultEventName.CREATED)]({
                data,
                meta: { roomName: buildEntityChannelName('role') },
            });
            await flushPromises();
        };

        const update = async (data: Partial<Role>) => {
            listeners[buildEventFullName('role', EntityDefaultEventName.UPDATED)]({
                data,
                meta: { roomName: buildEntityChannelName('role') },
            });
            await flushPromises();
        };

        return {
            manager: manager!,
            insert,
            update,
        };
    }

    async function mountFolder(getRoles: (req: FakeRequest) => Promise<ReturnType<typeof respond>>) {
        const { manager, update } = await mountSocketList(getRoles, { filters: { pathId: ['forum', 'mods'] } });

        return {
            manager,
            update: (pathId: string) => update({
                id: 'role-1',
                pathId,
                name: 'edited',
            }),
        };
    }

    it('refreshes the committed page after an update during pagination', async () => {
        const offsets : number[] = [];
        const page = servePages((offset) => rangeOfRoles(offset, offset + 10), 30, offsets);
        const { promise, resolve } = Promise.withResolvers<void>();
        const { manager, update } = await mountFolder(async (req) => {
            const response = page(req);

            if (offsets.length === 2) {
                await promise;
            }

            return response;
        });

        const load = manager.load({ pagination: { offset: 10, limit: 10 } });

        await update('other');
        resolve();
        await load;
        await flushPromises();

        expect(offsets).toEqual([0, 10, 10]);
        expect(manager.data.value[0]?.id).toEqual('role-10');
    });

    it('refreshes the committed filters after a failed search', async () => {
        const filters : (string | null)[] = [];
        const { promise, resolve } = Promise.withResolvers<void>();
        const { manager, update } = await mountFolder(async (req) => {
            filters.push(new URL(req.url, 'http://fake.test').searchParams.get('filter'));

            if (filters.length === 2) {
                await promise;

                throw new Error('Rejected search');
            }

            return respond([]);
        });

        const load = manager.load({ filters: { name: 'rejected' } });

        await update('other');
        resolve();
        await load;
        await flushPromises();

        expect(filters[1]).toContain('rejected');
        expect(filters).toHaveLength(3);
        expect(filters[2]).toEqual(filters[0]);
    });

    it('refreshes folder membership and totals only when an update can change them', async () => {
        let requests = 0;
        let rows = [{
            id: 'role-1',
            pathId: 'forum',
            name: 'admin',
        }];

        const { manager, update } = await mountFolder(async () => {
            requests += 1;

            return respond(rows);
        });

        await update('mods');
        expect(manager.data.value[0]?.pathId).toBe('mods');
        expect(manager.data.value[0]?.name).toEqual('edited');
        expect(requests).toEqual(1);

        rows = [];
        await update('other');
        expect(manager.data.value).toEqual([]);
        expect(manager.total.value).toEqual(0);

        rows = [{
            id: 'role-1',
            pathId: 'forum',
            name: 'edited',
        }];
        await update('forum');
        expect(manager.data.value).toEqual(rows);
        expect(manager.total.value).toEqual(1);
        expect(requests).toEqual(3);

        // A burst during a fetch needs just one follow-up request.
        rows = [];
        await Promise.all([update('other'), update('other'), update('other')]);
        expect(requests).toEqual(5);
        expect(manager.total.value).toEqual(0);
    });

    it('skips an unseen nonmatch only when the entire result is held', async () => {
        let requests = 0;
        const { manager, update } = await mountFolder(async () => {
            requests += 1;

            const page = respond([]);

            page.meta.total = requests === 2 ? 10 : 0;

            return page;
        });

        await update('other');
        expect(requests).toBe(1);

        await manager.load({ pagination: { offset: 10, limit: 10 } });
        await update('other');
        expect(requests).toBe(3);
        expect(manager.total.value).toBe(0);
    });

    it.each([true, false])('refreshes a sorted page when a held row changes position (filtered: %s)', async (filtered) => {
        let requests = 0;
        let first = { id: 'role-1', name: 'alpha' };
        const { manager, update } = await mountSocketList(async () => {
            requests += 1;

            const page = respond([first]);

            page.meta.limit = 1;
            page.meta.total = 2;

            return page;
        });

        await manager.load({
            filters: filtered ? contains('name', 'a') : {},
            sorts: { name: 'ASC' },
            pagination: { limit: 1, offset: 0 },
        });

        await update({
            id: 'role-1',
            name: 'alpha',
            displayName: 'Edited',
        });
        expect(requests).toBe(2);

        first = { id: 'role-2', name: 'beta' };
        await update({ id: 'role-1', name: 'zeta' });
        expect(manager.data.value).toEqual([first]);
        expect(manager.total.value).toBe(2);
        expect(requests).toBe(3);
    });

    it('does not replay a create into a later search when a superseded load finishes', async () => {
        const { promise, resolve } = Promise.withResolvers<void>();
        let requests = 0;
        const { manager, insert } = await mountSocketList(async () => {
            requests += 1;

            if (requests === 2) {
                await promise;
            }

            return respond([]);
        });

        const slow = manager.load();

        await flushPromises();
        await manager.load({ filters: contains('name', 'member') });
        await insert({ id: 'role-1', name: 'member' });
        await manager.load({ filters: contains('name', 'owner') });
        resolve();
        await slow;

        expect(manager.data.value).toEqual([]);
        expect(manager.total.value).toBe(0);
    });

    it('matches socket inserts locally and reloads for incomplete or ambiguous data', async () => {
        let requests = 0;
        const { manager, insert } = await mountSocketList(async () => {
            requests += 1;

            return respond([{ id: 'role-1', name: 'admin' }]);
        }, { filters: { name: 'admin' } });

        await insert({ id: 'role-2', name: 'member' });
        expect(manager.total.value).toBe(1);
        expect(requests).toBe(1);

        await insert({ id: 'role-3', name: 'admin' });
        expect(manager.data.value.map((row) => row.id)).toEqual(['role-1', 'role-3']);
        expect(manager.total.value).toBe(2);
        expect(requests).toBe(1);

        await insert({ id: 'role-4' });
        expect(requests).toBe(2);

        await insert({ id: 'role-5', name: 'ADMIN' });
        expect(requests).toBe(3);
    });
});
