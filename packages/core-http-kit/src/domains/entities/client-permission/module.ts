/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { ClientPermission } from '@authup/core-kit';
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
    ClientPermissionCreatePayload,
    ClientPermissionUpdatePayload,
    IClientPermissionAPI,
} from './types.ts';

export class ClientPermissionAPI extends BaseAPI implements IClientPermissionAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'client-permissions', options);
    }

    getMany(data?: EntityQueryInput<ClientPermission>, options?: APIRequestOptions) : Promise<EntityCollectionResponse<ClientPermission>> {
        return getEntityCollection(this.client, 'client-permissions', data, options);
    }

    getOne(id: ClientPermission['id'], data?: EntityQueryInput<ClientPermission>, options?: APIRequestOptions) : Promise<EntityRecordResponse<ClientPermission>> {
        return getEntity(this.client, 'client-permissions', id, data, options);
    }

    delete(id: ClientPermission['id'], options?: APIRequestOptions) : Promise<EntityRecordResponse<ClientPermission>> {
        return deleteEntity(this.client, 'client-permissions', id, options);
    }

    create(data: ClientPermissionCreatePayload, options?: APIRequestOptions) : Promise<EntityRecordResponse<ClientPermission>> {
        return createEntityVerbatim(this.client, 'client-permissions', data, options);
    }

    update(id: ClientPermission['id'], data: ClientPermissionUpdatePayload, options?: APIRequestOptions) : Promise<EntityRecordResponse<ClientPermission>> {
        return updateEntityVerbatim(this.client, 'client-permissions', id, data, options);
    }
}
