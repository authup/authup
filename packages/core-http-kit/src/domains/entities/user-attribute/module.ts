/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { UserAttribute } from '@authup/core-kit';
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
    IUserAttributeAPI,
    UserAttributeCreatePayload,
    UserAttributeUpdatePayload,
} from './types.ts';

export class UserAttributeAPI extends BaseAPI implements IUserAttributeAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'user-attributes', options);
    }

    getMany(data?: EntityQueryInput<UserAttribute>, options?: APIRequestOptions): Promise<EntityCollectionResponse<UserAttribute>> {
        return getEntityCollection(this.client, 'user-attributes', data, options);
    }

    getOne(roleId: UserAttribute['id'], record?: EntityQueryInput<UserAttribute>, options?: APIRequestOptions): Promise<EntityRecordResponse<UserAttribute>> {
        return getEntity(this.client, 'user-attributes', roleId, record, options);
    }

    delete(roleId: UserAttribute['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<UserAttribute>> {
        return deleteEntity(this.client, 'user-attributes', roleId, options);
    }

    create(data: UserAttributeCreatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<UserAttribute>> {
        return createEntity(this.client, 'user-attributes', data, options);
    }

    update(id: UserAttribute['id'], data: UserAttributeUpdatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<UserAttribute>> {
        return updateEntity(this.client, 'user-attributes', id, data, options);
    }
}
