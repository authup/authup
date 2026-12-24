/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Event as EventEntity } from '@authup/core-kit';
import { EventName, EventScope } from '@authup/core-kit';
import { describe, expect, it } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mountAdminPage } from '../utils/index.ts';

const EVENT_ID = '7a1d4b2c-3e5f-4a6b-8c9d-0e1f2a3b4c5d';

const now = new Date(0).toISOString();

function buildEvent(input: Partial<EventEntity>) : EventEntity {
    return {
        id: EVENT_ID,
        scope: EventScope.IDENTITY,
        name: EventName.LOGIN_FAILED,
        refType: null,
        refId: null,
        clientId: null,
        sessionId: null,
        actorType: null,
        actorId: null,
        actorName: null,
        requestPath: null,
        requestMethod: null,
        requestIpAddress: null,
        requestUserAgent: null,
        realmId: null,
        data: null,
        expiring: false,
        expiresAt: null,
        createdAt: now,
        ...input,
    };
}

describe('event names', () => {
    it('should render the localized event name in the /events list with the raw scope and name beside it', async () => {
        const events = [
            buildEvent({ id: '1', name: EventName.LOGIN_FAILED }),
            buildEvent({
                id: '2',
                scope: EventScope.ENTITY,
                name: EventName.CREATED,
            }),
        ];

        const { wrapper } = await mountAdminPage('/events', {
            handlers: {
                'GET /events': () => ({
                    data: events,
                    meta: {
                        total: events.length,
                        limit: 10,
                        offset: 0,
                    },
                }),
            },
        });

        const cells = wrapper.findAll('tbody tr').map((row) => row.find('td'));

        expect(cells).toHaveLength(2);
        expect(cells[0].find('.leading-tight').element.firstChild?.textContent?.trim()).toEqual('Failed sign-in');
        expect(cells[0].find('.text-fg-muted').text()).toEqual(`${EventScope.IDENTITY}.${EventName.LOGIN_FAILED}`);
        expect(cells[1].find('.leading-tight').element.firstChild?.textContent?.trim()).toEqual('Created');
        expect(cells[1].find('.text-fg-muted').text()).toEqual(`${EventScope.ENTITY}.${EventName.CREATED}`);
    });

    it('should match the localized event name when searching the /events list', async () => {
        const { wrapper, httpClient } = await mountAdminPage('/events', {
            handlers: {
                'GET /events': () => ({
                    data: [],
                    meta: {
                        total: 0,
                        limit: 10,
                        offset: 0,
                    },
                }),
            },
        });

        await wrapper.find('input[type="search"]').setValue('Failed sign-in');
        await new Promise((resolve) => {
            setTimeout(resolve, 350);
        });
        await flushPromises();

        const filters = httpClient.requests
            .map((request) => new URL(request.url, 'http://fake.test'))
            .filter((url) => url.pathname === '/events')
            .map((url) => url.searchParams.get('filter'));

        expect(filters.at(-1)).toEqual(`and(in(realmId,null,null),or(contains(name,'Failed sign-in'),in(name,'${EventName.LOGIN_FAILED}')))`);
    });

    it('should lead the /events/:id heading with the localized name and keep the raw name under it', async () => {
        const { wrapper } = await mountAdminPage(`/events/${EVENT_ID}`, {
            handlers: {
                [`GET /events/${EVENT_ID}`]: () => ({
                    data: buildEvent({ name: EventName.LOGIN_FAILED }),
                    meta: {},
                }),
            },
        });

        expect(wrapper.find('h1').text()).toEqual('Failed sign-in');
        expect(wrapper.find('.a-sub-title').text()).toEqual(EventName.LOGIN_FAILED);
    });
});
