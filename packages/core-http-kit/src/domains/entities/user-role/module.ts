/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { UserRole } from '@authup/core-kit';
import { BaseAPI } from '../../base.ts';
import {
    createEntityVerbatim,
    deleteEntity,
    getEntity,
    getEntityCollection,
    getEntitySchema,
} from '../../entity-request.ts';
import type { EntitySchemaResponse } from '../../stats/index.ts';
import type { APIRequestOptions, EntityCollectionResponse, EntityRecordResponse } from '../../types-base.ts';
import type {
    IUserRoleAPI,
    UserRoleCreatePayload,
} from './types.ts';

export class UserRoleAPI extends BaseAPI implements IUserRoleAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'user-roles', options);
    }

    getMany(data: EntityQueryInput<UserRole> = {}, options?: APIRequestOptions): Promise<EntityCollectionResponse<UserRole>> {
        return getEntityCollection(this.client, 'user-roles', data, options);
    }

    getOne(id: UserRole['id'], record?: EntityQueryInput<UserRole>, options?: APIRequestOptions): Promise<EntityRecordResponse<UserRole>> {
        return getEntity(this.client, 'user-roles', id, record, options);
    }

    delete(id: UserRole['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<UserRole>> {
        return deleteEntity(this.client, 'user-roles', id, options);
    }

    create(data: UserRoleCreatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<UserRole>> {
        return createEntityVerbatim(this.client, 'user-roles', data, options);
    }
}
