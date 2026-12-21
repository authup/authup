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
import { VCFilterChoice, createMemoryFilterStore } from '@vuecs/filters';
import { VCFormSelectSearch } from '@vuecs/forms';
import { createPinia } from 'pinia';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { AEventsView, provideEntityCollectionViewStore } from '../../src/index.ts';

const noop = () => undefined;

const REALM_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const USER_ID = '1c6d9f4e-2e3b-4d7c-8f80-9b0c1d2e3f40';
const FOREIGN_REALM_ID = '4e8f1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b';
const FOREIGN_USER_ID = '3e8f1b6a-4a5d-4f9e-8ba2-1d2e3f405162';

function mountView(props: Record<string, unknown> = {}, locale = 'en') {
    const urls : string[] = [];
    const pinia = createPinia();
    const collection = (request: { url: string }) => {
        urls.push(decodeURIComponent(request.url));

        return {
            data: [],
            meta: {
                total: 0,
                limit: 10,
                offset: 0,
            },
        };
    };
    const users = (request: { url: string }) => {
        const url = decodeURIComponent(request.url);

        urls.push(url);

        if (url.includes('nobody-matches-this')) {
            return {
                data: [],
                meta: {
                    total: 0,
                    limit: 50,
                    offset: 0,
                },
            };
        }

        if (url.includes('carol')) {
            return {
                data: [{
                    id: FOREIGN_USER_ID,
                    name: 'carol',
                    realmId: FOREIGN_REALM_ID,
                }],
                meta: {
                    total: 1,
                    limit: 50,
                    offset: 0,
                },
            };
        }

        return {
            data: [
                {
                    id: USER_ID,
                    name: 'alice',
                    displayName: 'Alice',
                },
                { id: '2d7e0a5f-3f4c-4e8d-9a91-0c1d2e3f4051', name: 'bob' },
            ],
            meta: {
                total: 2,
                limit: 50,
                offset: 0,
            },
        };
    };
    const httpClient = createFakeClient({
        handlers: {
            'GET /events': collection,
            'GET /users': users,
            'GET /users/:id': () => {
                throw new Error('not found');
            },
            'GET /realms': () => ({
                data: [{ id: FOREIGN_REALM_ID, name: 'foreign' }],
                meta: { total: 1 },
            }),
            '*': collection,
        },
    });
    const store = createMemoryFilterStore();

    const wrapper = mount(AEventsView, {
        props,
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
                    translatorLocale: locale,
                    cookieGet: noop,
                    cookieSet: noop,
                    cookieUnset: noop,
                }],
                {
                    install: (app: Parameters<typeof injectStore>[1]) => {
                        injectStore(pinia, app).setRealmManagement({ id: REALM_ID, name: 'other' });
                        provideEntityCollectionViewStore(store, app);
                    },
                },
            ],
        },
    });

    return {
        wrapper,
        store,
        userURLs: () => urls.filter((url) => url.startsWith('users')),
        eventURLs: () => urls.filter((url) => url.startsWith('events')),
    };
}

describe('AEventsView', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should not scope by realm by default', async () => {
        const { eventURLs } = mountView();

        await flushPromises();

        expect(eventURLs().at(-1)!).not.toContain('realmId');
    });

    it('should filter events by the managed realm and global when realm scoped', async () => {
        const { eventURLs } = mountView({ realmScoped: true });

        await flushPromises();

        const url = eventURLs().at(-1)!;

        expect(url).toContain(`in(realmId,'${REALM_ID}',null)`);
    });

    it('should hide the performer filter without an actor type', async () => {
        const { wrapper, userURLs } = mountView();

        await flushPromises();

        expect(wrapper.text()).not.toContain('Performed by');
        expect(userURLs()).toHaveLength(0);
    });

    it('should offer users as performers for actor type user', async () => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockResolvedValue(undefined);

        const {
            wrapper,
            store,
            userURLs,
        } = mountView();

        store.set({ actor: 'user' });
        await flushPromises();

        await vi.waitFor(() => expect(wrapper.text()).toContain('Performed by'));
        expect(userURLs()).toHaveLength(1);
        expect(userURLs()[0]).not.toContain('realmId');
    });

    it('should offer a performer from another realm and filter by its id', async () => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockResolvedValue(undefined);

        const {
            wrapper,
            store,
            eventURLs,
        } = mountView();

        store.set({ actor: 'user' });
        await flushPromises();

        const input = await vi.waitFor(() => wrapper.get('input[data-performer-search]'));

        await input.setValue('carol');

        const select = () => wrapper.findComponent(VCFormSelectSearch);

        await vi.waitFor(() => expect(select().props('options')).toEqual([
            { value: FOREIGN_USER_ID, label: 'carol (foreign)' },
        ]));

        select().vm.$emit('update:modelValue', FOREIGN_USER_ID);
        await flushPromises();

        expect(store.values.value.performer).toEqual(FOREIGN_USER_ID);
        await vi.waitFor(() => expect(eventURLs().at(-1)!).toContain(`eq(actorId,'${FOREIGN_USER_ID}')`));
    });

    it('should show the performer field even when no user matches', async () => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockResolvedValue(undefined);

        const { wrapper, store } = mountView();

        store.set({ actor: 'user' });
        await flushPromises();

        const input = await vi.waitFor(() => wrapper.get('input[data-performer-search]'));

        await input.setValue('nobody-matches-this');

        const select = () => wrapper.findComponent(VCFormSelectSearch);

        await vi.waitFor(() => expect(select().props('options')).toEqual([]));

        expect(wrapper.text()).toContain('Performed by');
    });

    it('should clear the performer search when the actor type changes', async () => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockResolvedValue(undefined);

        const { wrapper, store } = mountView();

        store.set({ actor: 'user' });
        await flushPromises();

        const input = await vi.waitFor(() => wrapper.get('input[data-performer-search]'));

        await input.setValue('carol');

        store.set({ actor: 'client' });
        await flushPromises();

        const next = await vi.waitFor(() => wrapper.get<HTMLInputElement>('input[data-performer-search]'));

        expect(next.element.value).toEqual('');
    });

    it('should filter by actorId', async () => {
        const { store, eventURLs } = mountView();

        store.set({ actor: 'user', performer: USER_ID });
        await flushPromises();

        await vi.waitFor(() => expect(eventURLs().at(-1)!).toContain(`eq(actorId,'${USER_ID}')`));
    });

    it('should clear the performer when the user picks another actor type', async () => {
        const { wrapper, store } = mountView();

        store.set({ actor: 'user', performer: USER_ID });
        await flushPromises();

        await wrapper.get('[role="radio"][value="client"]').trigger('click');
        await flushPromises();

        expect(store.values.value.actor).toEqual('client');
        expect(store.values.value.performer).toBeUndefined();
    });

    it('should keep a performer that arrives with the actor type', async () => {
        const { store } = mountView();

        store.set({ actor: 'user' });
        await flushPromises();

        store.set({ actor: 'client', performer: USER_ID });
        await flushPromises();

        expect(store.values.value.performer).toEqual(USER_ID);
    });

    it('should keep the performer field while a performer is set', async () => {
        const { wrapper, store } = mountView();

        store.set({ actor: 'user', performer: USER_ID });
        await flushPromises();

        expect(wrapper.text()).toContain('Performed by');
    });

    it('should name the performer search after its field', async () => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockResolvedValue(undefined);

        const { wrapper, store } = mountView();

        store.set({ actor: 'user' });
        await flushPromises();

        const input = await vi.waitFor(() => wrapper.get('input[data-performer-search]'));

        expect(input.attributes('aria-label')).toEqual('Performed by');
        expect(input.attributes('role')).toEqual('combobox');
    });

    it('should announce the performer search loading in the active locale', async () => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockResolvedValue(undefined);

        const { wrapper, store } = mountView({}, 'de');

        store.set({ actor: 'user' });
        await flushPromises();

        const select = await vi.waitFor(() => {
            const component = wrapper.findComponent(VCFormSelectSearch);

            expect(component.exists()).toBe(true);

            return component;
        });

        expect(select.props('busyContent')).toEqual('Wird geladen...');
    });

    it('should clear the performer through the Any choice', async () => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockResolvedValue(undefined);

        const { wrapper, store } = mountView();

        store.set({ actor: 'user', performer: USER_ID });
        await flushPromises();

        const input = await vi.waitFor(() => wrapper.get('input[data-performer-search]'));

        await input.trigger('focus');
        await input.trigger('click');

        const any = await vi.waitFor(() => {
            const option = wrapper
                .findAll('[role="option"]')
                .find((item) => item.text() === 'Any');

            expect(option).toBeDefined();

            return option!;
        });

        await any.trigger('click');
        await flushPromises();

        expect(store.values.value.performer).toBeUndefined();
    });

    it('should filter by every scope a comma list names', async () => {
        const { store, eventURLs } = mountView();

        store.set({ scope: 'identity,entity' });
        await flushPromises();

        await vi.waitFor(() => expect(eventURLs().at(-1)!).toMatch(/in\(scope,.*identity.*entity/));
    });

    it('should read a negated scope as an exclusion', async () => {
        const { store, eventURLs } = mountView();

        store.set({ scope: '!entity' });
        await flushPromises();

        await vi.waitFor(() => expect(eventURLs().at(-1)!).toContain("not(eq(scope,'entity'))"));
    });

    it('should write the checked scopes as a comma list in option order', async () => {
        const { wrapper, store } = mountView();

        await flushPromises();

        const check = async (label: string) => {
            const option = wrapper
                .findComponent(VCFilterChoice)
                .findAll('[role="checkbox"]')
                .find((item) => item.text() === label);

            await option!.trigger('click');
            await flushPromises();
        };

        await check('entity');
        await check('identity');

        expect(store.values.value.scope).toEqual('identity,entity');
    });
});
