/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import { buildQueryString, encodePathSegment } from '../../../helpers/index.ts';
import type { Role } from '@authup/core-kit';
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
    IRoleAPI,
    RoleCreatePayload,
    RoleSavePayload,
    RoleUpdatePayload,
} from './types.ts';
import { appendOwnerClientQuery, buildRequestConfig } from '../../utils.ts';

export class RoleAPI extends EntityAPI<Role, RoleCreatePayload, RoleUpdatePayload> implements IRoleAPI {
    constructor(context?: BaseAPIContext) {
        super('roles', context);
    }

    getStats(query: EntityStatsQuery<Role> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, this.path, query, options);
    }

    async getOne(roleId: Role['id'], record?: EntityQueryInput<Role>, options?: ClientOwnedRequestOptions): Promise<EntityRecordResponse<Role>> {
        const response = await this.client.get(
            appendOwnerClientQuery(`roles/${encodePathSegment(roleId)}${buildQueryString(record)}`, options),
            buildRequestConfig(options),
        );

        return response.data;
    }

    createOrUpdate(
        idOrName: string,
        data: RoleSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Role>> {
        return createOrUpdateEntity(this.client, this.path, idOrName, data, options);
    }
}
