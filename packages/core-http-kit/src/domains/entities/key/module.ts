/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import { encodePathSegment } from '../../../helpers/index.ts';
import type { Key } from '@authup/core-kit';
import { BaseAPI } from '../../base.ts';
import {
    createEntity,
    getEntity,
    getEntityCollection,
    getEntitySchema,
    getEntityStats,
    updateEntity,
} from '../../entity-request.ts';
import type { EntitySchemaResponse, EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type { APIRequestOptions, EntityCollectionResponse, EntityRecordResponse } from '../../types-base.ts';
import type {
    IKeyAPI,
    KeyCreatePayload,
    KeyDeleteOptions,
    KeyUpdatePayload,
} from './types.ts';
import { buildRequestConfig } from '../../utils.ts';

export class KeyAPI extends BaseAPI implements IKeyAPI {
    getStats(query: EntityStatsQuery<Key> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, 'keys', query, options);
    }

    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'keys', options);
    }

    getMany(data?: EntityQueryInput<Key>, options?: APIRequestOptions): Promise<EntityCollectionResponse<Key>> {
        return getEntityCollection(this.client, 'keys', data, options);
    }

    getOne(id: Key['id'], record?: EntityQueryInput<Key>, options?: APIRequestOptions): Promise<EntityRecordResponse<Key>> {
        return getEntity(this.client, 'keys', id, record, options);
    }

    create(data: KeyCreatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Key>> {
        return createEntity(this.client, 'keys', data, options);
    }

    update(id: Key['id'], data: KeyUpdatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Key>> {
        return updateEntity(this.client, 'keys', id, data, options);
    }

    async delete(id: Key['id'], options?: KeyDeleteOptions): Promise<EntityRecordResponse<Key>> {
        const response = await this.client.delete(`keys/${encodePathSegment(id)}${options && options.force ? '?force=true' : ''}`, buildRequestConfig(options));

        return response.data;
    }
}
