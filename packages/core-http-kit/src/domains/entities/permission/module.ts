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
import { EntityAPI } from '../../entity-api.ts';
import { createOrUpdateEntity, getEntityStats } from '../../entity-request.ts';
import type { EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type {
    APIRequestOptions,
    BaseAPIContext,
    ClientOwnedRequestOptions,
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

export class PermissionAPI extends EntityAPI<Permission, PermissionCreatePayload, PermissionUpdatePayload> implements IPermissionAPI {
    constructor(context?: BaseAPIContext) {
        super('permissions', context);
    }

    getStats(query: EntityStatsQuery<Permission> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, this.path, query, options);
    }

    async getOne(id: Permission['id'], record?: EntityQueryInput<Permission>, options?: ClientOwnedRequestOptions): Promise<EntityRecordResponse<Permission>> {
        const response = await this.client.get(
            appendOwnerClientQuery(`permissions/${encodePathSegment(id)}${buildQueryString(record)}`, options),
            buildRequestConfig(options),
        );

        return response.data;
    }

    createOrUpdate(
        idOrName: string,
        data: PermissionSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Permission>> {
        return createOrUpdateEntity(this.client, this.path, idOrName, data, options);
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
