/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import { buildQueryString, encodePathSegment } from '../../../helpers/index.ts';
import type { Policy } from '@authup/core-kit';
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
    BuiltInPolicyCreatePayload,
    BuiltInPolicyResponse,
    BuiltInPolicyUpdatePayload,
    IPolicyAPI,
    PolicyAPICheckResponse,
    PolicyCreatePayload,
    PolicyResponse,
    PolicyTypeCollectionResponse,
    PolicyUpdatePayload,
} from './types.ts';
import { appendOwnerClientQuery, buildRequestConfig } from '../../utils.ts';

export class PolicyAPI extends BaseAPI implements IPolicyAPI {
    async getTypes(options?: APIRequestOptions): Promise<PolicyTypeCollectionResponse> {
        const response = await this.client.get('policies/@types', buildRequestConfig(options));

        return response.data;
    }

    async getStats(query: EntityStatsQuery<Policy> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        const response = await this.client.get(buildStatsURL('policies', query), buildRequestConfig(options));

        return response.data;
    }

    async getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        const response = await this.client.get('policies/@schema', buildRequestConfig(options));

        return response.data;
    }

    async getMany<
        OUTPUT extends PolicyResponse = PolicyResponse,
    >(data?: EntityQueryInput<Policy & { parentId?: string | null }>, options?: APIRequestOptions): Promise<EntityCollectionResponse<OUTPUT>> {
        const response = await this.client.get(`policies${buildQueryString(data)}`, buildRequestConfig(options));

        return response.data;
    }

    async delete<
        OUTPUT extends PolicyResponse = PolicyResponse,
    >(id: Policy['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<OUTPUT>> {
        const response = await this.client.delete(`policies/${encodePathSegment(id)}`, buildRequestConfig(options));

        return response.data;
    }

    async getOne<
        OUTPUT extends PolicyResponse = PolicyResponse,
    >(id: Policy['id'], record?: EntityQueryInput<Policy>, options?: ClientOwnedRequestOptions) : Promise<EntityRecordResponse<OUTPUT>> {
        const response = await this.client.get(
            appendOwnerClientQuery(`policies/${encodePathSegment(id)}${buildQueryString(record)}`, options),
            buildRequestConfig(options),
        );

        return response.data;
    }

    async getOneExpanded<
        OUTPUT extends PolicyResponse = PolicyResponse,
    >(id: Policy['id'], record?: EntityQueryInput<Policy>, options?: ClientOwnedRequestOptions) : Promise<EntityRecordResponse<OUTPUT>> {
        const response = await this.client.get(
            appendOwnerClientQuery(`policies/${encodePathSegment(id)}/expanded${buildQueryString(record)}`, options),
            buildRequestConfig(options),
        );

        return response.data;
    }

    async create<
        INPUT extends PolicyCreatePayload = PolicyCreatePayload,
        OUTPUT extends PolicyResponse = PolicyResponse,
    >(data: INPUT, options?: APIRequestOptions): Promise<EntityRecordResponse<OUTPUT>> {
        const response = await this.client.post('policies', nullifyEmptyObjectProperties(data), buildRequestConfig(options));

        return response.data;
    }

    async createBuiltIn(
        data: BuiltInPolicyCreatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<BuiltInPolicyResponse>> {
        return this.create(data, options);
    }

    async update<
        INPUT extends PolicyUpdatePayload = PolicyUpdatePayload,
        OUTPUT extends PolicyResponse = PolicyResponse,
    >(id: Policy['id'], data: INPUT, options?: APIRequestOptions): Promise<EntityRecordResponse<OUTPUT>> {
        const response = await this.client.post(`policies/${encodePathSegment(id)}`, nullifyEmptyObjectProperties(data), buildRequestConfig(options));

        return response.data;
    }

    async updateBuiltIn(
        id: Policy['id'],
        data: BuiltInPolicyUpdatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<BuiltInPolicyResponse>> {
        return this.update(id, data, options);
    }

    async createOrUpdate<
        INPUT extends PolicyCreatePayload = PolicyCreatePayload,
        OUTPUT extends PolicyResponse = PolicyResponse,
    >(
        idOrName: string,
        data: INPUT,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<OUTPUT>> {
        const response = await this.client.put(`policies/${encodePathSegment(idOrName)}`, nullifyEmptyObjectProperties(data), buildRequestConfig(options));

        return response.data;
    }

    async createOrUpdateBuiltin(
        idOrName: string,
        data: BuiltInPolicyCreatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<BuiltInPolicyResponse>> {
        return this.createOrUpdate(idOrName, data, options);
    }

    async check(
        idOrName: string,
        data: Record<string, any> = {},
        options?: ClientOwnedRequestOptions,
    ) : Promise<PolicyAPICheckResponse> {
        const response = await this.client.post(
            appendOwnerClientQuery(`policies/${encodePathSegment(idOrName)}/check`, options),
            nullifyEmptyObjectProperties(data),
            buildRequestConfig(options),
        );

        return response.data;
    }
}
