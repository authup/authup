/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { UserPermission } from '@authup/core-kit';
import { BaseAPI } from '../../base.ts';
import {
    createEntity,
    deleteEntity,
    getEntity,
    getEntityCollection,
    getEntitySchema,
    updateEntity,
} from '../../entity-request.ts';
import type { EntitySchemaResponse } from '../../stats/index.ts';
import type { APIRequestOptions, EntityCollectionResponse, EntityRecordResponse } from '../../types-base.ts';
import type {
    IUserPermissionAPI,
    UserPermissionCreatePayload,
    UserPermissionUpdatePayload,
} from './types.ts';

export class UserPermissionAPI extends BaseAPI implements IUserPermissionAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'user-permissions', options);
    }

    getMany(data?: EntityQueryInput<UserPermission>, options?: APIRequestOptions) : Promise<EntityCollectionResponse<UserPermission>> {
        return getEntityCollection(this.client, 'user-permissions', data, options);
    }

    getOne(id: UserPermission['id'], record?: EntityQueryInput<UserPermission>, options?: APIRequestOptions) : Promise<EntityRecordResponse<UserPermission>> {
        return getEntity(this.client, 'user-permissions', id, record, options);
    }

    delete(id: UserPermission['id'], options?: APIRequestOptions) : Promise<EntityRecordResponse<UserPermission>> {
        return deleteEntity(this.client, 'user-permissions', id, options);
    }

    create(data: UserPermissionCreatePayload, options?: APIRequestOptions) : Promise<EntityRecordResponse<UserPermission>> {
        return createEntity(this.client, 'user-permissions', data, options);
    }

    update(id: UserPermission['id'], data: UserPermissionUpdatePayload, options?: APIRequestOptions) : Promise<EntityRecordResponse<UserPermission>> {
        return updateEntity(this.client, 'user-permissions', id, data, options);
    }
}
