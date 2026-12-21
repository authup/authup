/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { install } from '@authup/client-web-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import vuecs from '@vuecs/core';
import installOverlays from '@vuecs/overlays';
import installTable from '@vuecs/table';
import { flushPromises, mount } from '@vue/test-utils';
import type { FilterStore } from '@vuecs/filters';
import { createMemoryFilterStore } from '@vuecs/filters';
import { VCFormCheckbox } from '@vuecs/forms';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import type { App, Component } from 'vue';
import {
    AEventsView,
    APoliciesView,
    ASessionsView,
    provideEntityCollectionViewStore,
} from '../../src/index.ts';

const noop = () => undefined;

const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';

function mountView(component: Component, store: FilterStore, props: Record<string, unknown> = {}) {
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

    const wrapper = mount(component, {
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
                    httpClient: createFakeClient({ handlers: { '*': collection } }),
                    pinia,
                    isServer: true,
                    translatorLocale: 'en',
                    cookieGet: noop,
                    cookieSet: noop,
                    cookieUnset: noop,
                }],
                { install: (app: App) => provideEntityCollectionViewStore(store, app) },
            ],
        },
    });

    return {
        wrapper,
        last: (prefix: string) => urls.filter((url) => url.startsWith(prefix)).at(-1) ?? '',
    };
}

describe('typed filter values', () => {
    it.each([
        ['sessions', ASessionsView, 'expiring', 'expiresAt'],
        ['policies', APoliciesView, 'top', 'parentId'],
    ])('should read the %s switch as a boolean', async (prefix, component, key, field) => {
        for (const [raw, applies] of [['true', true], ['false', false], ['yes', false]] as const) {
            const { last } = mountView(component, createMemoryFilterStore({ [key]: raw }));

            await flushPromises();

            expect(last(prefix).includes(field)).toBe(applies);
        }
    });

    it.each([
        ['sessions', ASessionsView, 'expiring'],
        ['policies', APoliciesView, 'top'],
    ])('should write the %s switch as true and unset it when off', async (_prefix, component, key) => {
        const store = createMemoryFilterStore();
        const { wrapper } = mountView(component, store);

        await flushPromises();

        const checkbox = wrapper.findAllComponents(VCFormCheckbox).at(-1)!;

        checkbox.vm.$emit('update:modelValue', true);
        await flushPromises();

        expect(store.values.value[key]).toEqual('true');

        checkbox.vm.$emit('update:modelValue', false);
        await flushPromises();

        expect(store.values.value).not.toHaveProperty(key);
    });

    it('should read an unknown event involvement as both', async () => {
        const subject = { type: 'user', id: USER_ID };

        const both = mountView(AEventsView, createMemoryFilterStore({ involvement: 'bogus' }), { subject });

        await flushPromises();

        expect(both.last('events')).toContain('references.refId');
        expect(both.last('events')).toContain('actorId');

        const actions = mountView(AEventsView, createMemoryFilterStore({ involvement: 'actions' }), { subject });

        await flushPromises();

        expect(actions.last('events')).not.toContain('references.refId');
        expect(actions.last('events')).toContain('actorId');
    });
});
