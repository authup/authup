/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { ClientTokenExchangeCapability } from '@authup/core-kit';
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
    ClientTokenExchangeCapabilityCreatePayload,
    ClientTokenExchangeCapabilityUpdatePayload,
    IClientTokenExchangeCapabilityAPI,
} from './types.ts';

export class ClientTokenExchangeCapabilityAPI extends BaseAPI implements IClientTokenExchangeCapabilityAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'client-token-exchange-capabilities', options);
    }

    getMany(
        data?: EntityQueryInput<ClientTokenExchangeCapability>,
        options?: APIRequestOptions,
    ): Promise<EntityCollectionResponse<ClientTokenExchangeCapability>> {
        return getEntityCollection(this.client, 'client-token-exchange-capabilities', data, options);
    }

    getOne(
        id: ClientTokenExchangeCapability['id'],
        record?: EntityQueryInput<ClientTokenExchangeCapability>,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<ClientTokenExchangeCapability>> {
        return getEntity(this.client, 'client-token-exchange-capabilities', id, record, options);
    }

    delete(id: ClientTokenExchangeCapability['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<ClientTokenExchangeCapability>> {
        return deleteEntity(this.client, 'client-token-exchange-capabilities', id, options);
    }

    create(
        data: ClientTokenExchangeCapabilityCreatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<ClientTokenExchangeCapability>> {
        return createEntityVerbatim(this.client, 'client-token-exchange-capabilities', data, options);
    }

    update(
        id: ClientTokenExchangeCapability['id'],
        data: ClientTokenExchangeCapabilityUpdatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<ClientTokenExchangeCapability>> {
        return updateEntityVerbatim(this.client, 'client-token-exchange-capabilities', id, data, options);
    }
}
