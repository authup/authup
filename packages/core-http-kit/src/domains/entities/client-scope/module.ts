/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { ClientScope } from '@authup/core-kit';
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
    ClientScopeCreatePayload,
    IClientScopeAPI,
} from './types.ts';

export class ClientScopeAPI extends BaseAPI implements IClientScopeAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'client-scopes', options);
    }

    getMany(data?: EntityQueryInput<ClientScope>, options?: APIRequestOptions) : Promise<EntityCollectionResponse<ClientScope>> {
        return getEntityCollection(this.client, 'client-scopes', data, options);
    }

    getOne(id: ClientScope['id'], record?: EntityQueryInput<ClientScope>, options?: APIRequestOptions) : Promise<EntityRecordResponse<ClientScope>> {
        return getEntity(this.client, 'client-scopes', id, record, options);
    }

    delete(id: ClientScope['id'], options?: APIRequestOptions) : Promise<EntityRecordResponse<ClientScope>> {
        return deleteEntity(this.client, 'client-scopes', id, options);
    }

    create(data: ClientScopeCreatePayload, options?: APIRequestOptions) : Promise<EntityRecordResponse<ClientScope>> {
        return createEntityVerbatim(this.client, 'client-scopes', data, options);
    }
}
