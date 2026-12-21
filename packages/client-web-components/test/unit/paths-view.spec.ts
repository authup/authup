/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import { injectStore, install } from '@authup/client-web-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { FakeHandlerMap, FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises, mount } from '@vue/test-utils';
import vuecs from '@vuecs/core';
import { createMemoryFilterStore } from '@vuecs/filters';
import installOverlays from '@vuecs/overlays';
import installTable from '@vuecs/table';
import { createPinia } from 'pinia';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { App } from 'vue';
import {
    APagination,
    APathsView,
    PATH_SCOPE_LIMIT,
    provideEntityCollectionViewStore,
} from '../../src/index.ts';

const REALM_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11';
const OTHER_REALM_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c12';

const DATES = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };

const GLOBAL_FORUM = {
    id: 'global-forum',
    path: 'forum',
    realmId: null,
    ...DATES,
};
const REALM_FORUM = {
    id: 'realm-forum',
    path: 'forum',
    realmId: REALM_ID,
    ...DATES,
};

const confirmDialog = vi.hoisted(() => vi.fn(async (_options: { title: string, description: string }) => true));

vi.mock('@vuecs/overlays', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useAlertDialog: () => confirmDialog,
}));

const noop = () => undefined;

const page = (data: unknown[], total = data.length) => ({
    data,
    meta: {
        total,
        limit: 50,
        offset: 0,
    },
});

const count = (total: number) => () => page([], total);

const refuse = () => {
    throw new Error('refused');
};

const COUNTS : FakeHandlerMap = {
    'GET /users': count(3),
    'GET /clients': count(1),
    'GET /roles': count(0),
    'GET /permissions': count(4),
    'GET /policies': count(2),
};

const mounted : { unmount: () => void }[] = [];

beforeEach(() => {
    confirmDialog.mockClear();
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockResolvedValue(undefined);
});

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }

    vi.restoreAllMocks();
});

async function mountView(options: {
    path?: string,
    page?: string,
    sort?: string,
    withRealm?: boolean,
    handlers?: FakeHandlerMap,
    /** The answer to the read of the subtree a delete removes. */
    subtree?: () => unknown,
    locale?: string
} = {}) {
    const pinia = createPinia();
    const store = createMemoryFilterStore({
        ...(options.path ? { path: options.path } : {}),
        ...(options.page ? { page: options.page } : {}),
        ...(options.sort ? { sort: options.sort } : {}),
    });
    const httpClient = createFakeClient({
        handlers: {
            'GET /paths': (request: FakeRequest) => (options.subtree && decodeURIComponent(request.url).includes(`page[limit]=${PATH_SCOPE_LIMIT}`) ?
                options.subtree() :
                page([GLOBAL_FORUM, REALM_FORUM])),
            'DELETE /paths/:id': () => ({ data: GLOBAL_FORUM, meta: {} }),
            ...COUNTS,
            ...options.handlers,
        },
    });

    const wrapper = mount(APathsView, {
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
                    translatorLocale: options.locale ?? 'en',
                    cookieGet: noop,
                    cookieSet: noop,
                    cookieUnset: noop,
                }],
                {
                    install: (app: App) => {
                        provideEntityCollectionViewStore(store, app);

                        if (options.withRealm ?? true) {
                            injectStore(pinia, app).setRealmManagement({ id: REALM_ID, name: 'tenant' });
                        }
                    },
                },
            ],
        },
    });

    mounted.push(wrapper);

    await flushPromises();

    const reads = (name: string) => httpClient.requests
        .filter((request) => request.method === 'GET')
        .map((request) => decodeURIComponent(request.url))
        .filter((url) => url.replace(/^\//, '').startsWith(name));

    return {
        wrapper,
        store,
        httpClient,
        reads,
        /** The read of the subtree a delete removes. */
        subtreeRead: () => reads('paths').findLast((url) => url.includes(`page[limit]=${PATH_SCOPE_LIMIT}`)),
        /** Click delete in the row of a folder, and answer what the dialog said. */
        async remove(row: 'global' | 'realm') {
            await wrapper.findAll('tbody tr').at(row === 'global' ? 0 : 1)!
                .find('button[aria-label]')
                .trigger('click');
            await vi.waitFor(() => expect(confirmDialog).toHaveBeenCalledTimes(1));
            await flushPromises();

            return confirmDialog.mock.calls[0]![0].description;
        },
    };
}

describe('the folders listed', () => {
    it('should be those of the realm and the global ones, marked as such', async () => {
        const { wrapper, reads } = await mountView();

        expect(reads('paths')).toHaveLength(1);
        expect(reads('paths')[0]).toContain(`filter=in(realmId,'${REALM_ID}',null)`);

        const index = wrapper.findAll('thead th').findIndex((cell) => cell.text() === 'Global');

        expect(index).toBeGreaterThan(-1);
        expect(wrapper.findAll('tbody tr').map((row) => row.findAll('td').at(index)!
            .find('[name]')
            .attributes('name'))).toEqual(['fa6-solid:check', 'fa6-solid:xmark']);
    });

    it('should be narrowed to a folder in both trees', async () => {
        const { reads } = await mountView({ path: 'forum' });

        expect(reads('paths')[0])
            .toContain(`and(in(realmId,'${REALM_ID}',null),or(eq(path,'forum'),startsWith(path,'forum/')))`);
    });

    it.each([
        [undefined, 'sort=path,id'],
        ['-createdAt', 'sort=-createdAt,id'],
    ])('should be ordered by a unique key last (%s)', async (sort, expected) => {
        const { wrapper, reads } = await mountView({ sort });

        expect(reads('paths')[0]).toMatch(new RegExp(`${expected}(&|$)`));
        // the tiebreak is not a sort the visitor chose
        expect(wrapper.find('[data-sort-indicators]').text()).not.toMatch(/\bid\b/i);
        expect(wrapper.findAll('thead th[aria-sort="ascending"], thead th[aria-sort="descending"]')).toHaveLength(1);
    });

    it('should never be those of every realm', async () => {
        const { reads } = await mountView({ withRealm: false });

        expect(reads('paths')[0]).toContain('filter=in(realmId,null)');
    });
});

describe('the folder delete', () => {
    it('should count what the subtree of a realm folder holds', async () => {
        const {
            httpClient,
            reads,
            subtreeRead,
            remove,
        } = await mountView({ subtree: () => page([{ id: 'a' }, { id: 'b' }, { id: 'c' }]) });

        expect(await remove('realm')).toEqual('This deletes the folder and 2 subfolders. ' +
            'Everything filed there is kept but loses its folder. ' +
            'Affected: 3 Users, 1 Client, 0 Roles, 4 Permissions, 2 Policies. ' +
            'This action cannot be undone.');

        expect(subtreeRead()).toContain(`and(eq(realmId,'${REALM_ID}'),or(`);

        for (const name of ['users', 'clients', 'roles', 'permissions', 'policies']) {
            expect(reads(name)).toHaveLength(1);
            // in every realm the actor can read
            expect(reads(name)[0]).toContain('filter=in(pathId,\'a\',\'b\',\'c\')');
            expect(reads(name)[0]).toMatch(/page\[limit\]=1(&|$)/);
        }

        expect(httpClient.requests.find((request) => request.method === 'DELETE')!.url).toContain('paths/realm-forum');
    });

    it('should read the global tree only for a global folder, and name the other realms', async () => {
        const { subtreeRead, remove } = await mountView({ subtree: () => page([{ id: 'a' }, { id: 'b' }]) });

        const text = await remove('global');

        expect(text).toContain('and 1 subfolder. ');
        expect(text).toContain('The folder is global, so rows in other realms may be affected too.');
        expect(subtreeRead()).toContain('and(eq(realmId,null),or(');
        expect(subtreeRead()).not.toContain(REALM_ID);
    });

    it('should read the tree of the row, not of the managed realm', async () => {
        const { subtreeRead, remove } = await mountView({ handlers: { 'GET /paths': () => page([GLOBAL_FORUM, { ...REALM_FORUM, realmId: OTHER_REALM_ID }]) } });

        await remove('realm');

        expect(subtreeRead()).toContain(`eq(realmId,'${OTHER_REALM_ID}')`);
    });

    it('should leave out a count that was refused, and only that one', async () => {
        const { remove } = await mountView({
            subtree: () => page([{ id: 'a' }]),
            handlers: { 'GET /clients': refuse, 'GET /policies': refuse },
        });

        expect(await remove('realm')).toContain(' Affected: 3 Users, 0 Roles, 4 Permissions. This action');
    });

    it('should name no count when all were refused', async () => {
        const { remove } = await mountView({
            subtree: () => page([{ id: 'a' }]),
            handlers: Object.fromEntries(Object.keys(COUNTS).map((key) => [key, refuse])),
        });

        expect(await remove('realm')).toEqual('This deletes the folder. ' +
            'Everything filed there is kept but loses its folder. ' +
            'This action cannot be undone.');
    });

    it.each([
        ['failed', refuse],
        ['too large', () => page(Array.from({ length: PATH_SCOPE_LIMIT }, (_, index) => ({ id: `${index}` })), 1000)],
    ])('should say that the counts are unknown for a subtree read that is %s', async (_name, subtree) => {
        const { reads, remove } = await mountView({ subtree });

        const text = await remove('global');

        expect(text).toEqual('This deletes the folder and all its subfolders. The counts could not be read. ' +
            'Everything filed there is kept but loses its folder. ' +
            'The folder is global, so rows in other realms may be affected too. ' +
            'This action cannot be undone.');
        expect(reads('users')).toHaveLength(0);
    });

    it.each([
        ['en', 'This deletes the folder. Everything filed there is kept'],
        ['de', 'Dies löscht den Ordner. Alles darin Abgelegte bleibt erhalten'],
        ['fr', 'Cette action supprime le dossier. Tout ce qui y est classé est conservé'],
        ['es', 'Esto elimina la carpeta. Todo lo archivado ahí se conserva'],
    ])('should name no subfolders for a folder without any (%s)', async (locale, expected) => {
        const { remove } = await mountView({ locale, subtree: () => page([{ id: 'a' }]) });

        expect((await remove('global')).startsWith(expected)).toBe(true);
    });

    it.each([
        ['fr', 'des lignes d\'autres domaines peuvent aussi être concernées.'],
        ['es', 'también pueden verse afectadas filas de otros dominios.'],
    ])('should say that other realms may be affected (%s)', async (locale, expected) => {
        const { remove } = await mountView({ locale, subtree: () => page([{ id: 'a' }]) });

        expect(await remove('global')).toContain(expected);
    });

    it('should drop the subfolders from the list, and keep the same path of the other tree', async () => {
        const global = [GLOBAL_FORUM, {
            ...GLOBAL_FORUM,
            id: 'global-forum-x',
            path: 'forum/x',
        }];
        const realm = [REALM_FORUM, {
            ...REALM_FORUM,
            id: 'realm-forum-x',
            path: 'forum/x',
        }];
        let deleted = false;

        const { wrapper, remove } = await mountView({
            handlers: {
                'GET /paths': () => page([...(deleted ? [] : global), ...realm]),
                'DELETE /paths/:id': () => {
                    deleted = true;

                    return { data: GLOBAL_FORUM, meta: {} };
                },
            },
        });

        expect(wrapper.findAll('tbody tr')).toHaveLength(4);

        await remove('global');

        await vi.waitFor(() => expect(wrapper.findAll('tbody tr')
            .map((row) => row.findAll('td').at(0)!.text())).toEqual(['forum', 'forum/x']));
        expect(wrapper.findAll('tbody [name="fa6-solid:check"]')).toHaveLength(0);
        expect(wrapper.findComponent(APagination).props('meta')).toMatchObject({ total: 2 });
        expect(wrapper.findComponent(APathsView).emitted('deleted')).toHaveLength(1);
    });

    it('should return to the last page left when the page is gone with the subtree', async () => {
        let deleted = false;

        const {
            reads,
            remove,
            store,
        } = await mountView({
            page: '2',
            handlers: {
                'GET /paths': () => page([GLOBAL_FORUM, REALM_FORUM], deleted ? 5 : 12),
                'DELETE /paths/:id': () => {
                    deleted = true;

                    return { data: GLOBAL_FORUM, meta: {} };
                },
            },
        });

        expect(reads('paths')[0]).toContain('page[offset]=10');

        await remove('global');

        await vi.waitFor(() => expect(reads('paths').at(-1)).toMatch(/page\[offset\]=0|^(?!.*page\[offset\])/));
        expect(store.values.value.page).toBeUndefined();
    });

    it('should read as whole sentences in German', async () => {
        const { remove } = await mountView({ locale: 'de', subtree: () => page([{ id: 'a' }, { id: 'b' }]) });

        expect(await remove('global')).toEqual('Dies löscht den Ordner und 1 Unterordner. ' +
            'Alles darin Abgelegte bleibt erhalten, verliert aber seinen Ordner. ' +
            'Betroffen: 3 Benutzer, 1 Client, 0 Rollen, 4 Berechtigungen, 2 Richtlinien. ' +
            'Der Ordner ist global, daher können auch Einträge in anderen Organisationen betroffen sein. ' +
            'Diese Aktion kann nicht rückgängig gemacht werden.');
    });
});
