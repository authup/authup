/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import { buildQueryString, encodePathSegment } from '../../../helpers/index.ts';
import type { Realm } from '@authup/core-kit';
import { EntityAPI } from '../../entity-api.ts';
import { createOrUpdateEntity, getEntityStats } from '../../entity-request.ts';
import type { EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type { APIRequestOptions, BaseAPIContext, EntityRecordResponse } from '../../types-base.ts';
import type {
    IRealmAPI,
    RealmCreatePayload,
    RealmRecordResponse,
    RealmSavePayload,
    RealmUpdatePayload,
} from './types.ts';
import { buildRequestConfig } from '../../utils.ts';

export class RealmAPI extends EntityAPI<Realm, RealmCreatePayload, RealmUpdatePayload> implements IRealmAPI {
    constructor(context?: BaseAPIContext) {
        super('realms', context);
    }

    getStats(query: EntityStatsQuery<Realm> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, this.path, query, options);
    }

    async getOne(id: Realm['id'], record?: EntityQueryInput<Realm>, options?: APIRequestOptions): Promise<RealmRecordResponse> {
        const response = await this.client.get(`realms/${encodePathSegment(id)}${buildQueryString(record)}`, buildRequestConfig(options));

        return response.data;
    }

    createOrUpdate(
        idOrName: string,
        data: RealmSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Realm>> {
        return createOrUpdateEntity(this.client, this.path, idOrName, data, options);
    }
}
