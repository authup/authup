/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { RoleAttribute } from '@authup/core-kit';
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
    IRoleAttributeAPI,
    RoleAttributeCreatePayload,
    RoleAttributeUpdatePayload,
} from './types.ts';

export class RoleAttributeAPI extends BaseAPI implements IRoleAttributeAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'role-attributes', options);
    }

    getMany(data?: EntityQueryInput<RoleAttribute>, options?: APIRequestOptions): Promise<EntityCollectionResponse<RoleAttribute>> {
        return getEntityCollection(this.client, 'role-attributes', data, options);
    }

    getOne(roleId: RoleAttribute['id'], record?: EntityQueryInput<RoleAttribute>, options?: APIRequestOptions): Promise<EntityRecordResponse<RoleAttribute>> {
        return getEntity(this.client, 'role-attributes', roleId, record, options);
    }

    delete(roleId: RoleAttribute['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<RoleAttribute>> {
        return deleteEntity(this.client, 'role-attributes', roleId, options);
    }

    create(data: RoleAttributeCreatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<RoleAttribute>> {
        return createEntity(this.client, 'role-attributes', data, options);
    }

    update(id: RoleAttribute['id'], data: RoleAttributeUpdatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<RoleAttribute>> {
        return updateEntity(this.client, 'role-attributes', id, data, options);
    }
}
