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
import {
    createEntity,
    createOrUpdateEntity,
    deleteEntity,
    getEntitySchema,
    getEntityStats,
    updateEntity,
} from '../../entity-request.ts';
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

    getStats(query: EntityStatsQuery<Policy> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, 'policies', query, options);
    }

    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'policies', options);
    }

    async getMany<
        OUTPUT extends PolicyResponse = PolicyResponse,
    >(data?: EntityQueryInput<Policy & { parentId?: string | null }>, options?: APIRequestOptions): Promise<EntityCollectionResponse<OUTPUT>> {
        const response = await this.client.get(`policies${buildQueryString(data)}`, buildRequestConfig(options));

        return response.data;
    }

    delete<
        OUTPUT extends PolicyResponse = PolicyResponse,
    >(id: Policy['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<OUTPUT>> {
        return deleteEntity(this.client, 'policies', id, options);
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

    create<
        INPUT extends PolicyCreatePayload = PolicyCreatePayload,
        OUTPUT extends PolicyResponse = PolicyResponse,
    >(data: INPUT, options?: APIRequestOptions): Promise<EntityRecordResponse<OUTPUT>> {
        return createEntity(this.client, 'policies', data, options);
    }

    async createBuiltIn(
        data: BuiltInPolicyCreatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<BuiltInPolicyResponse>> {
        return this.create(data, options);
    }

    update<
        INPUT extends PolicyUpdatePayload = PolicyUpdatePayload,
        OUTPUT extends PolicyResponse = PolicyResponse,
    >(id: Policy['id'], data: INPUT, options?: APIRequestOptions): Promise<EntityRecordResponse<OUTPUT>> {
        return updateEntity(this.client, 'policies', id, data, options);
    }

    async updateBuiltIn(
        id: Policy['id'],
        data: BuiltInPolicyUpdatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<BuiltInPolicyResponse>> {
        return this.update(id, data, options);
    }

    createOrUpdate<
        INPUT extends PolicyCreatePayload = PolicyCreatePayload,
        OUTPUT extends PolicyResponse = PolicyResponse,
    >(
        idOrName: string,
        data: INPUT,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<OUTPUT>> {
        return createOrUpdateEntity(this.client, 'policies', idOrName, data, options);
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
