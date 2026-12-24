/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import { buildQueryString } from '../../../helpers/index.ts';
import type { Event } from '@authup/core-kit';
import { BaseAPI } from '../../base.ts';
import {
    getEntity,
    getEntityCollection,
    getEntitySchema,
} from '../../entity-request.ts';
import { buildStatsURL } from '../../stats/index.ts';
import type { EntitySchemaResponse } from '../../stats/index.ts';
import type { APIRequestOptions, EntityCollectionResponse, EntityRecordResponse } from '../../types-base.ts';
import type { EventStatsQuery, EventStatsResponse, IEventAPI } from './types.ts';
import { buildRequestConfig } from '../../utils.ts';

export class EventAPI extends BaseAPI implements IEventAPI {
    async getStats(query: EventStatsQuery = {}, options?: APIRequestOptions): Promise<EventStatsResponse> {
        const response = await this.client.get(buildStatsURL<Event>('events', query), buildRequestConfig(options));

        return response.data;
    }

    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'events', options);
    }

    getMany(data?: EntityQueryInput<Event>, options?: APIRequestOptions): Promise<EntityCollectionResponse<Event>> {
        return getEntityCollection(this.client, 'events', data, options);
    }

    async getFeed(data?: EntityQueryInput<Event>, options?: APIRequestOptions): Promise<EntityCollectionResponse<Event>> {
        const response = await this.client.get(`events/@feed${buildQueryString(data)}`, buildRequestConfig(options));

        return response.data;
    }

    getOne(id: Event['id'], record?: EntityQueryInput<Event>, options?: APIRequestOptions): Promise<EntityRecordResponse<Event>> {
        return getEntity(this.client, 'events', id, record, options);
    }
}
