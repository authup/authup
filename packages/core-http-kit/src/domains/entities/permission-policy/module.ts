/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { PermissionPolicy } from '@authup/core-kit';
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
    IPermissionPolicyAPI,
    PermissionPolicyCreatePayload,
} from './types.ts';

export class PermissionPolicyAPI extends BaseAPI implements IPermissionPolicyAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'permission-policies', options);
    }

    getMany(data?: EntityQueryInput<PermissionPolicy>, options?: APIRequestOptions) : Promise<EntityCollectionResponse<PermissionPolicy>> {
        return getEntityCollection(this.client, 'permission-policies', data, options);
    }

    getOne(id: PermissionPolicy['id'], record?: EntityQueryInput<PermissionPolicy>, options?: APIRequestOptions) : Promise<EntityRecordResponse<PermissionPolicy>> {
        return getEntity(this.client, 'permission-policies', id, record, options);
    }

    delete(id: PermissionPolicy['id'], options?: APIRequestOptions) : Promise<EntityRecordResponse<PermissionPolicy>> {
        return deleteEntity(this.client, 'permission-policies', id, options);
    }

    create(data: PermissionPolicyCreatePayload, options?: APIRequestOptions) : Promise<EntityRecordResponse<PermissionPolicy>> {
        return createEntityVerbatim(this.client, 'permission-policies', data, options);
    }
}
