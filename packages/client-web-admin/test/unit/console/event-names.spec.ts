/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EventStatsResponse } from '@authup/core-http-kit';
import { EventName, EventScope } from '@authup/core-kit';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { mountPage } from '../../utils/console.ts';

// chart.js measures its canvas, which happy-dom cannot lay out.
vi.mock('../../../src/console/components/dashboard/EventVolumeChart.vue', async () => {
    const { defineComponent } = await import('vue');

    return { default: defineComponent({ render: () => null }) };
});

describe('event names', () => {
    it('should rank events on the dashboard under their localized name with the raw scope and name beside it', async () => {
        const response : EventStatsResponse = {
            data: [
                {
                    createdAt: '2026-09-22T00:00:00.000Z',
                    scope: EventScope.OAUTH2,
                    name: EventName.LOGIN,
                    count: 3,
                },
            ],
            meta: {
                from: '2026-09-15T00:00:00.000Z',
                to: '2026-09-22T10:00:00.000Z',
                bucket: 'day',
                total: 3,
                enabled: true,
                retentionDays: 90,
                entityRetentionDays: 7,
                aggregateFrom: null,
                entityAggregateFrom: null,
                schema: {} as EventStatsResponse['meta']['schema'],
            },
        };

        const { wrapper } = await mountPage('/', { 'GET /events/@stats': () => response });

        const entry = wrapper.find('li');

        expect(entry.find('small').text()).toEqual(`${EventScope.OAUTH2}.${EventName.LOGIN}`);
        expect(entry.find('span').text()).toEqual(`Sign-in ${EventScope.OAUTH2}.${EventName.LOGIN}`);
    });
});
