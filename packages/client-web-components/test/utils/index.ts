/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createFakeClient } from '@authup/core-http-kit/testing';
import type { FakeClient, FakeHandlerMap, FakeRequest } from '@authup/core-http-kit/testing';
import { mount } from '@vue/test-utils';
import type { Component } from 'vue';
import vuecs from '@vuecs/core';
import installOverlays from '@vuecs/overlays';
import installTable from '@vuecs/table';
import installTree from '@vuecs/tree';
import { createPinia } from 'pinia';
import { ALoginForm } from '../../src/components/workflows/login/index.ts';
import { install } from '@authup/client-web-kit';
import type { Options } from '@authup/client-web-kit';
import { AUTHORIZATION_SUBJECT, buildAuthorizationCatalog } from './authorization.ts';

const noop = () => undefined;

type KitMountProps<C> = NonNullable<Parameters<typeof mount<C>>[1]>['props'];

export function mountKitComponent<C extends Component>(
    component: C,
    props?: KitMountProps<C>,
    handlers: FakeHandlerMap = {},
    overrides: Partial<Options> = {},
    mountOptions: {
        slots?: Record<string, string>,
        stubs?: Record<string, boolean>,
        components?: Record<string, Component>
    } = {},
) {
    const pinia = createPinia();
    const httpClient = createFakeClient({
        handlers: {
            'POST /token': () => ({
                access_token: 'xyz',
                token_type: 'Bearer',
                expires_in: 3600,
                refresh_token: 'abc',
            }),
            // The store refuses to commit a session the endpoint reports as
            // inactive, and builds its evaluator from the catalog plus the
            // introspected subject, so both have to be answered even where
            // the spec cares about neither. The subject is the fixture's;
            // specs that want a resolved realm say so themselves.
            'POST /token/introspect': () => ({
                active: true,
                sub: AUTHORIZATION_SUBJECT,
                sub_kind: 'user',
            }),
            'GET /authorization': () => buildAuthorizationCatalog(),
            ...handlers,
        },
    });

    const options : Options = {
        baseURL: 'http://fake.test',
        httpClient,
        pinia,
        isServer: true,
        cookieGet: noop,
        cookieSet: noop,
        cookieUnset: noop,
        ...overrides,
    };

    const wrapper = mount(component, {
        props,
        slots: mountOptions.slots,
        global: {
            components: { VCIcon: { render: () => null }, ...mountOptions.components },
            stubs: mountOptions.stubs,
            plugins: [
                pinia,
                [vuecs, {}],
                // app-level Toast/AlertDialog managers (what the consumer
                // apps get from their own installOverlays call)
                installOverlays,
                // `VCTree` is generic, so a component rendering it resolves
                // it globally rather than through `components: {}`.
                installTree,
                // `VCTable` is generic too (the entity views render it).
                installTable,
                [{ install }, options],
            ],
        },
    });

    return {
        wrapper,
        httpClient,
        pinia,
    };
}

export function mountLoginForm(
    props: Record<string, any> = {},
    handlers: FakeHandlerMap = {},
) {
    return mountKitComponent(ALoginForm, props, handlers);
}

export function findTokenRequest(httpClient: FakeClient) : FakeRequest | undefined {
    return httpClient.requests.find(
        (request) => request.method === 'POST' &&
            new URL(request.url, 'http://localhost').pathname === '/token',
    );
}
