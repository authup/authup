/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import { buildQueryString, encodePathSegment } from '../../../helpers/index.ts';
import type { Role } from '@authup/core-kit';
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
    IRoleAPI,
    RoleCreatePayload,
    RoleSavePayload,
    RoleUpdatePayload,
} from './types.ts';
import { appendOwnerClientQuery, buildRequestConfig } from '../../utils.ts';

export class RoleAPI extends BaseAPI implements IRoleAPI {
    getStats(query: EntityStatsQuery<Role> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, 'roles', query, options);
    }

    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'roles', options);
    }

    getMany(data?: EntityQueryInput<Role>, options?: APIRequestOptions): Promise<EntityCollectionResponse<Role>> {
        return getEntityCollection(this.client, 'roles', data, options);
    }

    async getOne(roleId: Role['id'], record?: EntityQueryInput<Role>, options?: ClientOwnedRequestOptions): Promise<EntityRecordResponse<Role>> {
        const response = await this.client.get(
            appendOwnerClientQuery(`roles/${encodePathSegment(roleId)}${buildQueryString(record)}`, options),
            buildRequestConfig(options),
        );

        return response.data;
    }

    delete(roleId: Role['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<Role>> {
        return deleteEntity(this.client, 'roles', roleId, options);
    }

    create(data: RoleCreatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Role>> {
        return createEntity(this.client, 'roles', data, options);
    }

    update(id: Role['id'], data: RoleUpdatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Role>> {
        return updateEntity(this.client, 'roles', id, data, options);
    }

    createOrUpdate(
        idOrName: string,
        data: RoleSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Role>> {
        return createOrUpdateEntity(this.client, 'roles', idOrName, data, options);
    }
}
