/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import { buildQueryString, encodePathSegment } from '../../../helpers/index.ts';
import type { Realm } from '@authup/core-kit';
import { BaseAPI } from '../../base.ts';
import {
    createEntity,
    createOrUpdateEntity,
    deleteEntity,
    getEntityCollection,
    getEntitySchema,
    getEntityStats,
    updateEntity,
} from '../../entity-request.ts';
import type { EntitySchemaResponse, EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type { APIRequestOptions, EntityCollectionResponse, EntityRecordResponse } from '../../types-base.ts';
import type {
    IRealmAPI,
    RealmCreatePayload,
    RealmRecordResponse,
    RealmSavePayload,
    RealmUpdatePayload,
} from './types.ts';
import { buildRequestConfig } from '../../utils.ts';

export class RealmAPI extends BaseAPI implements IRealmAPI {
    getStats(query: EntityStatsQuery<Realm> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, 'realms', query, options);
    }

    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'realms', options);
    }

    getMany(data?: EntityQueryInput<Realm>, options?: APIRequestOptions): Promise<EntityCollectionResponse<Realm>> {
        return getEntityCollection(this.client, 'realms', data, options);
    }

    async getOne(id: Realm['id'], record?: EntityQueryInput<Realm>, options?: APIRequestOptions): Promise<RealmRecordResponse> {
        const response = await this.client.get(`realms/${encodePathSegment(id)}${buildQueryString(record)}`, buildRequestConfig(options));

        return response.data;
    }

    delete(id: Realm['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<Realm>> {
        return deleteEntity(this.client, 'realms', id, options);
    }

    create(data: RealmCreatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Realm>> {
        return createEntity(this.client, 'realms', data, options);
    }

    update(realmId: Realm['id'], data: RealmUpdatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Realm>> {
        return updateEntity(this.client, 'realms', realmId, data, options);
    }

    createOrUpdate(
        idOrName: string,
        data: RealmSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Realm>> {
        return createOrUpdateEntity(this.client, 'realms', idOrName, data, options);
    }
}
