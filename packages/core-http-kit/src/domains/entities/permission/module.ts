/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import { buildQueryString, encodePathSegment } from '../../../helpers/index.ts';
import type { Permission } from '@authup/core-kit';
import { nullifyEmptyObjectProperties } from '../../../utils/index.ts';
import { BaseAPI } from '../../base.ts';
import { buildStatsURL } from '../../stats/index.ts';
import type { EntitySchemaResponse, EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type {
    APIRequestOptions,
    ClientOwnedRequestOptions,
    EntityCollectionResponse,
    EntityRecordResponse,
} from '../../types-base.ts';
import type {
    IPermissionAPI,
    PermissionAPICheckResponse,
    PermissionCreatePayload,
    PermissionSavePayload,
    PermissionUpdatePayload,
} from './types.ts';
import { appendOwnerClientQuery, buildRequestConfig } from '../../utils.ts';

export class PermissionAPI extends BaseAPI implements IPermissionAPI {
    async getStats(query: EntityStatsQuery<Permission> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        const response = await this.client.get(buildStatsURL('permissions', query), buildRequestConfig(options));

        return response.data;
    }

    async getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        const response = await this.client.get('permissions/@schema', buildRequestConfig(options));

        return response.data;
    }

    async getMany(data?: EntityQueryInput<Permission>, options?: APIRequestOptions): Promise<EntityCollectionResponse<Permission>> {
        const response = await this.client.get(`permissions${buildQueryString(data)}`, buildRequestConfig(options));

        return response.data;
    }

    async delete(id: Permission['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<Permission>> {
        const response = await this.client.delete(`permissions/${encodePathSegment(id)}`, buildRequestConfig(options));

        return response.data;
    }

    async getOne(id: Permission['id'], record?: EntityQueryInput<Permission>, options?: ClientOwnedRequestOptions): Promise<EntityRecordResponse<Permission>> {
        const response = await this.client.get(
            appendOwnerClientQuery(`permissions/${encodePathSegment(id)}${buildQueryString(record)}`, options),
            buildRequestConfig(options),
        );

        return response.data;
    }

    async create(data: PermissionCreatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Permission>> {
        const response = await this.client.post('permissions', nullifyEmptyObjectProperties(data), buildRequestConfig(options));

        return response.data;
    }

    async update(id: Permission['id'], data: PermissionUpdatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Permission>> {
        const response = await this.client.post(`permissions/${encodePathSegment(id)}`, nullifyEmptyObjectProperties(data), buildRequestConfig(options));

        return response.data;
    }

    async createOrUpdate(
        idOrName: string,
        data: PermissionSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Permission>> {
        const response = await this.client.put(`permissions/${encodePathSegment(idOrName)}`, nullifyEmptyObjectProperties(data), buildRequestConfig(options));

        return response.data;
    }

    async check(
        idOrName: string,
        data: Record<string, any> = {},
        options?: ClientOwnedRequestOptions,
    ) : Promise<PermissionAPICheckResponse> {
        const response = await this.client.post(
            appendOwnerClientQuery(`permissions/${encodePathSegment(idOrName)}/check`, options),
            nullifyEmptyObjectProperties(data),
            buildRequestConfig(options),
        );

        return response.data;
    }
}
