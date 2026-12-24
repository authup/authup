/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import { encodePathSegment } from '../../../helpers/index.ts';
import type { Client } from '@authup/core-kit';
import { BaseAPI } from '../../base.ts';
import {
    createEntity,
    createOrUpdateEntity,
    deleteEntity,
    getEntity,
    getEntityCollection,
    getEntitySchema,
    getEntityStats,
    updateEntity,
} from '../../entity-request.ts';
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
    getStats(query: EntityStatsQuery<Client> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, 'clients', query, options);
    }

    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'clients', options);
    }

    getMany(
        options?: EntityQueryInput<Client>,
        requestOptions?: APIRequestOptions,
    ): Promise<EntityCollectionResponse<Client>> {
        return getEntityCollection(this.client, 'clients', options, requestOptions);
    }

    getOne(
        id: Client['id'],
        options?: EntityQueryInput<Client>,
        requestOptions?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Client>> {
        return getEntity(this.client, 'clients', id, options, requestOptions);
    }

    delete(
        id: Client['id'],
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Client>> {
        return deleteEntity(this.client, 'clients', id, options);
    }

    create(
        data: ClientCreatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Client>> {
        return createEntity(this.client, 'clients', data, options);
    }

    update(
        id: Client['id'],
        data: ClientUpdatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Client>> {
        return updateEntity(this.client, 'clients', id, data, options);
    }

    createOrUpdate(
        idOrName: string,
        data: ClientSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Client>> {
        return createOrUpdateEntity(this.client, 'clients', idOrName, data, options);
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
