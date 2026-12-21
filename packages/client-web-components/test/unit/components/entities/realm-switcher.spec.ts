/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import { injectStore } from '@authup/client-web-kit';
import type { Realm, User } from '@authup/core-kit';
import { PermissionName } from '@authup/core-kit';
import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ARealmSwitcher } from '../../../../src/index.ts';
import ARealmSwitcherList from '../../../../src/components/entities/realm/ARealmSwitcherList.vue';
import type { EntitySocketManagerCreateContext } from '../../../../src/components/utility/entity/socket/type.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const MASTER = { id: '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3a', name: 'master' } as Realm;
const OTHER = {
    id: '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3b',
    name: 'other',
    displayName: 'Other',
} as Realm;
const THIRD = { id: '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3c', name: 'third' } as Realm;

const socket = vi.hoisted(() => ({ ctx: undefined as Record<string, any> | undefined }));

vi.mock('../../../../src/components/utility/entity/socket/index.ts', async (importOriginal) => {
    const original = await importOriginal<Record<string, any>>();

    return {
        ...original,
        defineEntitySocketManager: (ctx: EntitySocketManagerCreateContext<any, any>) => {
            socket.ctx = ctx;

            return original.defineEntitySocketManager(ctx);
        },
    };
});

function realmHandlers(realms: Realm[]) : FakeHandlerMap {
    return { 'GET /realms': () => ({ data: realms, meta: { total: realms.length } }) };
}

function allowRealmRead(allowed: boolean) {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx) => {
        const names = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

        if (!allowed || !names.includes(PermissionName.REALM_READ)) {
            throw new Error('denied');
        }
    });
}

const mounted : { unmount: () => void }[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }

    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

async function mountSwitcher(handlers: FakeHandlerMap, props: Record<string, unknown> = {}) {
    const result = mountKitComponent(ARealmSwitcher, props, handlers, {}, { stubs: { VCIcon: true } });
    const store = injectStore(result.pinia, result.wrapper.vm.$.appContext.app);

    store.setRealmManagement(MASTER);
    mounted.push(result.wrapper);
    await flushPromises();

    return { ...result, store };
}

const realmReads = (requests: { method: string, url: string }[]) => requests
    .filter((request) => request.method === 'GET' && request.url.startsWith('realms'));

describe('components/entities/realm/ARealmSwitcher', () => {
    it('should be a plain label without REALM_READ, and read no realms', async () => {
        allowRealmRead(false);

        const { wrapper, httpClient } = await mountSwitcher(realmHandlers([MASTER, OTHER]));

        expect(wrapper.find('.a-realm-switcher-name').text()).toEqual('master');
        expect(wrapper.find('button').exists()).toBe(false);
        expect(realmReads(httpClient.requests)).toHaveLength(0);
    });

    it('should be a plain label when only one realm is readable', async () => {
        allowRealmRead(true);

        const { wrapper } = await mountSwitcher(realmHandlers([MASTER]));

        expect(wrapper.find('.a-realm-switcher-name').text()).toEqual('master');
        expect(wrapper.find('button').exists()).toBe(false);
    });

    it('should open a dialog under a focused search, mark the current realm and switch to the selected one', async () => {
        allowRealmRead(true);

        const { wrapper, store } = await mountSwitcher(realmHandlers([MASTER, OTHER, THIRD]));

        expect(wrapper.find('.a-realm-switcher-name').text()).toEqual('master');

        const toggle = wrapper.find('button.a-realm-switcher-toggle');

        expect(toggle.attributes('aria-label')).toContain('master');
        expect(toggle.attributes('aria-haspopup')).toEqual('dialog');

        await toggle.trigger('click');
        await flushPromises();

        expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();

        const options = [...document.body.querySelectorAll<HTMLButtonElement>('.a-realm-switcher-option')];

        expect(options.map((option) => option.textContent?.trim())).toEqual(['master', 'Other', 'third']);
        expect(options.map((option) => option.getAttribute('aria-current'))).toEqual(['true', null, null]);
        expect(document.activeElement).toBe(document.body.querySelector('.a-realm-search-input'));

        options[1]!.click();
        await flushPromises();

        expect(store.realmManagement).toEqual({
            id: OTHER.id,
            name: OTHER.name,
            displayName: OTHER.displayName,
        });
        expect(wrapper.emitted('select')![0]![0]).toEqual(OTHER);
        expect(document.body.querySelector('.a-realm-switcher-option')).toBeNull();
        expect(wrapper.find('.a-realm-switcher-name').text()).toEqual('Other');
    });

    it('should mark the realm the identity belongs to', async () => {
        allowRealmRead(true);

        const result = mountKitComponent(
            ARealmSwitcherList,
            { currentId: MASTER.id, ownId: OTHER.id },
            realmHandlers([MASTER, OTHER]),
            {},
            { stubs: { VCIcon: true } },
        );

        mounted.push(result.wrapper);
        await flushPromises();

        const options = result.wrapper.findAll('.a-realm-switcher-option');

        expect(options[0]!.find('.a-realm-switcher-option-own').exists()).toBe(false);
        expect(options[1]!.find('.a-realm-switcher-option-own').text()).toEqual('Your realm');
    });

    it('should search on the server, with the current realm first', async () => {
        allowRealmRead(true);

        const many = 'abcdefghijkl'.split('').map((letter, index) => ({
            id: `0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e${(index + 16).toString(16)}`,
            name: `realm-${letter}`,
        }) as Realm);
        const current = many[6]!;

        const {
            wrapper,
            store,
            httpClient,
        } = await mountSwitcher(realmHandlers([...many]));

        store.setRealmManagement(current);
        await flushPromises();

        await wrapper.find('button.a-realm-switcher-toggle').trigger('click');
        await flushPromises();

        const input = document.body.querySelector<HTMLInputElement>('.a-realm-search-input');

        expect(input).not.toBeNull();
        expect(document.activeElement).toBe(input);

        const names = () => [...document.body.querySelectorAll('.a-realm-switcher-option')]
            .map((option) => option.textContent?.trim());

        expect(names()[0]).toEqual(current.name);
        expect(names()).toHaveLength(many.length);

        input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        expect(document.activeElement?.textContent?.trim()).toEqual(current.name);
        input!.focus();

        input!.value = 'realm-b';
        input!.dispatchEvent(new Event('input'));

        await vi.waitFor(() => {
            expect(realmReads(httpClient.requests).some((request) => decodeURIComponent(request.url).includes('realm-b'))).toBe(true);
        });
        await flushPromises();

        expect(names()[0]).toEqual(current.name);
    });

    it('should pin the current realm when it is beyond the page the list reads', async () => {
        allowRealmRead(true);

        const beyond = { id: '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2eff', name: 'zulu' } as Realm;

        const { wrapper, store } = await mountSwitcher({
            ...realmHandlers([MASTER, OTHER]),
            'GET /realms/:id': () => ({ data: beyond, meta: {} }),
        });

        store.setRealmManagement(beyond);
        await flushPromises();

        await wrapper.find('button.a-realm-switcher-toggle').trigger('click');
        await flushPromises();

        const options = [...document.body.querySelectorAll('.a-realm-switcher-option')];

        expect(options.map((option) => option.textContent?.trim())).toEqual(['zulu', 'master', 'Other']);
        expect(options[0]!.getAttribute('aria-current')).toEqual('true');
    });

    describe('recently used realms', () => {
        const USER = {
            id: '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e01',
            name: 'alice',
            email: null,
            displayName: null,
        } as unknown as User;
        const letters = 'abcdefgh'.split('');
        const realms = letters.map((letter, index) => ({
            id: `0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e1${index}`,
            name: `realm-${letter}`,
        }) as Realm);

        /** The list reads a page holding the first four realms, by id every readable one. */
        const pagedHandlers = (readable: Realm[] = realms) : FakeHandlerMap => ({
            'GET /realms': (request) => {
                const url = decodeURIComponent(request.url);
                const data = url.includes('(id') ?
                    readable.filter((realm) => url.includes(realm.id)) :
                    readable.slice(0, 4);

                return { data, meta: { total: readable.length } };
            },
            'GET /realms/:id': (request) => ({ data: readable.find((realm) => request.url.includes(realm.id)), meta: {} }),
        });

        const recentNames = () => [...document.body.querySelectorAll('.a-realm-switcher-recent-item')]
            .map((item) => item.textContent?.trim().replace('realm-', ''));

        async function mountFor(user: User, handlers: FakeHandlerMap = pagedHandlers()) {
            const result = await mountSwitcher(handlers);

            result.store.setUser(user);
            result.store.setRealmManagement(realms[0]!);
            await flushPromises();

            return {
                ...result,
                toggle: async () => {
                    await result.wrapper.find('button.a-realm-switcher-toggle').trigger('click');
                    await flushPromises();
                },
            };
        }

        async function choose(name: string) {
            const option = [...document.body.querySelectorAll<HTMLButtonElement>('.a-realm-switcher-option')]
                .find((el) => el.textContent?.trim() === name);

            option!.click();
            await flushPromises();
        }

        beforeEach(() => {
            localStorage.clear();
            allowRealmRead(true);
        });

        it('should offer the realms used last, newest first and once each, without the current one', async () => {
            const { toggle } = await mountFor(USER);

            await toggle();
            expect(recentNames()).toEqual([]);

            await choose('realm-c');
            await toggle();
            expect(recentNames()).toEqual(['a']);

            await choose('realm-d');
            await toggle();
            expect(recentNames()).toEqual(['c', 'a']);

            const chip = [...document.body.querySelectorAll<HTMLButtonElement>('.a-realm-switcher-recent-item')][1]!;

            chip.click();
            await flushPromises();
            await toggle();

            expect(recentNames()).toEqual(['d', 'c']);
        });

        it('should keep the recent realms of the newest opening', async () => {
            localStorage.setItem(`authup:recent-realms:${USER.id}`, JSON.stringify([realms[1]!.id]));

            const slow = Promise.withResolvers<void>();
            let byIdReads = 0;
            const base = pagedHandlers();

            const { wrapper, toggle } = await mountFor(USER, {
                ...base,
                'GET /realms': async (request) => {
                    if (decodeURIComponent(request.url).includes('(id')) {
                        byIdReads += 1;

                        if (byIdReads === 1) {
                            await slow.promise;

                            return { data: [realms[1]!], meta: { total: 1 } };
                        }

                        return { data: [], meta: { total: 0 } };
                    }

                    return base['GET /realms']!(request);
                },
            });

            await toggle();
            await wrapper.find('button.a-realm-switcher-toggle').trigger('click');
            await flushPromises();

            if (!document.body.querySelector('[role="dialog"]')) {
                await toggle();
            }

            slow.resolve();
            await flushPromises();

            expect(recentNames()).toEqual([]);
        });

        it('should drop one that can no longer be read', async () => {
            localStorage.setItem(`authup:recent-realms:${USER.id}`, JSON.stringify([realms[6]!.id, realms[7]!.id]));

            const { toggle } = await mountFor(USER, pagedHandlers(realms.slice(0, 7)));

            await toggle();

            expect(recentNames()).toEqual(['g']);
        });

        it('should keep the last five per user', async () => {
            const { toggle } = await mountFor(USER);

            localStorage.setItem(`authup:recent-realms:${USER.id}`, JSON.stringify(realms.slice(3).map((realm) => realm.id)));
            await toggle();
            await choose('realm-b');

            expect(JSON.parse(localStorage.getItem(`authup:recent-realms:${USER.id}`)!))
                .toEqual([realms[1], realms[0], realms[3], realms[4], realms[5]].map((realm) => realm!.id));

            const other = await mountFor({ ...USER, id: '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e02' });

            await other.toggle();

            expect(recentNames()).toEqual([]);
        });

        it('should switch realms where site data is blocked', async () => {
            vi.spyOn(Object.getPrototypeOf(localStorage), 'getItem').mockImplementation(() => {
                throw new Error('blocked');
            });
            vi.spyOn(Object.getPrototypeOf(localStorage), 'setItem').mockImplementation(() => {
                throw new Error('blocked');
            });

            const { store, toggle } = await mountFor(USER);

            await toggle();
            await choose('realm-b');

            expect(store.realmManagement?.id).toEqual(realms[1]!.id);
        });
    });

    it('should keep the verdict of the newest realm-count read', async () => {
        allowRealmRead(true);

        const slow = Promise.withResolvers<void>();
        let reads = 0;

        const { wrapper } = await mountSwitcher({
            'GET /realms': async () => {
                reads += 1;

                if (reads === 2) {
                    await slow.promise;

                    return { data: [MASTER], meta: { total: 1 } };
                }

                return { data: [MASTER, OTHER], meta: { total: 2 } };
            },
        });

        const probe = () => socket.ctx!.onCreated() as Promise<void>;

        const stale = probe();

        await probe();
        slow.resolve();
        await stale;
        await flushPromises();

        expect(wrapper.find('button.a-realm-switcher-toggle').exists()).toBe(true);
    });
});
