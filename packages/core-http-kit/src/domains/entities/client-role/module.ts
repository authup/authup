/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { ClientRole } from '@authup/core-kit';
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
    ClientRoleCreatePayload,
    IClientRoleAPI,
} from './types.ts';

export class ClientRoleAPI extends BaseAPI implements IClientRoleAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'client-roles', options);
    }

    getMany(data: EntityQueryInput<ClientRole> = {}, options?: APIRequestOptions): Promise<EntityCollectionResponse<ClientRole>> {
        return getEntityCollection(this.client, 'client-roles', data, options);
    }

    getOne(id: ClientRole['id'], record?: EntityQueryInput<ClientRole>, options?: APIRequestOptions): Promise<EntityRecordResponse<ClientRole>> {
        return getEntity(this.client, 'client-roles', id, record, options);
    }

    delete(id: ClientRole['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<ClientRole>> {
        return deleteEntity(this.client, 'client-roles', id, options);
    }

    create(data: ClientRoleCreatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<ClientRole>> {
        return createEntityVerbatim(this.client, 'client-roles', data, options);
    }
}
