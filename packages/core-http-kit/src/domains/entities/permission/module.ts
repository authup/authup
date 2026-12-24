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
    getStats(query: EntityStatsQuery<Permission> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, 'permissions', query, options);
    }

    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'permissions', options);
    }

    getMany(data?: EntityQueryInput<Permission>, options?: APIRequestOptions): Promise<EntityCollectionResponse<Permission>> {
        return getEntityCollection(this.client, 'permissions', data, options);
    }

    delete(id: Permission['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<Permission>> {
        return deleteEntity(this.client, 'permissions', id, options);
    }

    async getOne(id: Permission['id'], record?: EntityQueryInput<Permission>, options?: ClientOwnedRequestOptions): Promise<EntityRecordResponse<Permission>> {
        const response = await this.client.get(
            appendOwnerClientQuery(`permissions/${encodePathSegment(id)}${buildQueryString(record)}`, options),
            buildRequestConfig(options),
        );

        return response.data;
    }

    create(data: PermissionCreatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Permission>> {
        return createEntity(this.client, 'permissions', data, options);
    }

    update(id: Permission['id'], data: PermissionUpdatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Permission>> {
        return updateEntity(this.client, 'permissions', id, data, options);
    }

    createOrUpdate(
        idOrName: string,
        data: PermissionSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Permission>> {
        return createOrUpdateEntity(this.client, 'permissions', idOrName, data, options);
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
