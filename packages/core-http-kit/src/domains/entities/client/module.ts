/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EffectivePermissionsResponse } from '../permission/types.ts';
import type { EntityQueryInput } from '../../../helpers/index.ts';
import { buildQueryString, encodePathSegment } from '../../../helpers/index.ts';
import type { Client } from '@authup/core-kit';
import { nullifyEmptyObjectProperties } from '../../../utils/index.ts';
import { BaseAPI } from '../../base.ts';
import { buildStatsURL } from '../../stats/index.ts';
import type { EntitySchemaResponse, EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type { APIRequestOptions, EntityCollectionResponse, EntityRecordResponse } from '../../types-base.ts';
import type {
    ClientCreatePayload,
    ClientSavePayload,
    ClientSecretRotatePayload,
    ClientSecretRotateResponse,
    ClientUpdatePayload,
    IClientAPI,
} from './types.ts';
import { buildRequestConfig } from '../../utils.ts';

export class ClientAPI extends BaseAPI implements IClientAPI {
    async getStats(query: EntityStatsQuery<Client> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        const response = await this.client.get(buildStatsURL('clients', query), buildRequestConfig(options));

        return response.data;
    }

    async getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        const response = await this.client.get('clients/@schema', buildRequestConfig(options));

        return response.data;
    }

    async getMany(
        options?: EntityQueryInput<Client>,
        requestOptions?: APIRequestOptions,
    ): Promise<EntityCollectionResponse<Client>> {
        const response = await this.client
            .get(`clients${buildQueryString(options)}`, buildRequestConfig(requestOptions));

        return response.data;
    }

    async getOne(
        id: Client['id'],
        options?: EntityQueryInput<Client>,
        requestOptions?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Client>> {
        const response = await this.client
            .get(`clients/${encodePathSegment(id)}${buildQueryString(options)}`, buildRequestConfig(requestOptions));

        return response.data;
    }

    async delete(
        id: Client['id'],
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Client>> {
        const response = await this.client
            .delete(`clients/${encodePathSegment(id)}`, buildRequestConfig(options));

        return response.data;
    }

    async create(
        data: ClientCreatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Client>> {
        const response = await this.client
            .post('clients', nullifyEmptyObjectProperties(data), buildRequestConfig(options));

        return response.data;
    }

    async update(
        id: Client['id'],
        data: ClientUpdatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Client>> {
        const response = await this.client.post(`clients/${encodePathSegment(id)}`, nullifyEmptyObjectProperties(data), buildRequestConfig(options));

        return response.data;
    }

    async createOrUpdate(
        idOrName: string,
        data: ClientSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Client>> {
        const response = await this.client.put(`clients/${encodePathSegment(idOrName)}`, nullifyEmptyObjectProperties(data), buildRequestConfig(options));

        return response.data;
    }

    async getEffectivePermissions(
        id: Client['id'],
        options?: APIRequestOptions,
    ): Promise<EffectivePermissionsResponse> {
        const response = await this.client.get(`clients/${encodePathSegment(id)}/permissions/@effective`, buildRequestConfig(options));

        return response.data;
    }

    async rotateSecret(
        id: Client['id'],
        data: ClientSecretRotatePayload = {},
        options?: APIRequestOptions,
    ): Promise<ClientSecretRotateResponse> {
        const response = await this.client.post(`clients/${encodePathSegment(id)}/secret`, data, buildRequestConfig(options));

        return response.data;
    }
}
