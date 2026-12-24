/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import { buildQueryString } from '../../../helpers/index.ts';
import type { Session } from '@authup/core-kit';
import { BaseAPI } from '../../base.ts';
import {
    deleteEntity,
    getEntity,
    getEntityCollection,
    getEntitySchema,
    getEntityStats,
} from '../../entity-request.ts';
import type { EntitySchemaResponse, EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type { APIRequestOptions, EntityCollectionResponse, EntityRecordResponse } from '../../types-base.ts';
import type { ISessionAPI, SessionDeleteManyResponse } from './types.ts';
import { buildRequestConfig } from '../../utils.ts';

export class SessionAPI extends BaseAPI implements ISessionAPI {
    getStats(query: EntityStatsQuery<Session> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, 'sessions', query, options);
    }

    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'sessions', options);
    }

    getMany(data?: EntityQueryInput<Session>, options?: APIRequestOptions): Promise<EntityCollectionResponse<Session>> {
        return getEntityCollection(this.client, 'sessions', data, options);
    }

    getOne(id: Session['id'], record?: EntityQueryInput<Session>, options?: APIRequestOptions): Promise<EntityRecordResponse<Session>> {
        return getEntity(this.client, 'sessions', id, record, options);
    }

    delete(id: Session['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<Session>> {
        return deleteEntity(this.client, 'sessions', id, options);
    }

    async deleteMany(data?: EntityQueryInput<Session>, options?: APIRequestOptions): Promise<SessionDeleteManyResponse> {
        const response = await this.client.delete(`sessions${buildQueryString(data)}`, buildRequestConfig(options));

        return response.data;
    }
}
