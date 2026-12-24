/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { RolePermission } from '@authup/core-kit';
import { BaseAPI } from '../../base.ts';
import {
    createEntityVerbatim,
    deleteEntity,
    getEntity,
    getEntityCollection,
    getEntitySchema,
    updateEntityVerbatim,
} from '../../entity-request.ts';
import type { EntitySchemaResponse } from '../../stats/index.ts';
import type { APIRequestOptions, EntityCollectionResponse, EntityRecordResponse } from '../../types-base.ts';
import type {
    IRolePermissionAPI,
    RolePermissionCreatePayload,
    RolePermissionUpdatePayload,
} from './types.ts';

export class RolePermissionAPI extends BaseAPI implements IRolePermissionAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'role-permissions', options);
    }

    getMany(data?: EntityQueryInput<RolePermission>, options?: APIRequestOptions) : Promise<EntityCollectionResponse<RolePermission>> {
        return getEntityCollection(this.client, 'role-permissions', data, options);
    }

    getOne(id: RolePermission['id'], record?: EntityQueryInput<RolePermission>, options?: APIRequestOptions) : Promise<EntityRecordResponse<RolePermission>> {
        return getEntity(this.client, 'role-permissions', id, record, options);
    }

    delete(id: RolePermission['id'], options?: APIRequestOptions) : Promise<EntityRecordResponse<RolePermission>> {
        return deleteEntity(this.client, 'role-permissions', id, options);
    }

    create(data: RolePermissionCreatePayload, options?: APIRequestOptions) : Promise<EntityRecordResponse<RolePermission>> {
        return createEntityVerbatim(this.client, 'role-permissions', data, options);
    }

    update(id: RolePermission['id'], data: RolePermissionUpdatePayload, options?: APIRequestOptions) : Promise<EntityRecordResponse<RolePermission>> {
        return updateEntityVerbatim(this.client, 'role-permissions', id, data, options);
    }
}
