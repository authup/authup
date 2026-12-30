/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { encodePathSegment } from '../../../helpers/index.ts';
import type { Client } from '@authup/core-kit';
import { EntityAPI } from '../../entity-api.ts';
import { createOrUpdateEntity, getEntityStats } from '../../entity-request.ts';
import type { EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type { APIRequestOptions, BaseAPIContext, EntityRecordResponse } from '../../types-base.ts';
import type {
    ClientCreatePayload,
    ClientSavePayload,
    ClientSecretRotatePayload,
    ClientSecretRotateResponse,
    ClientUpdatePayload,
    IClientAPI,
} from './types.ts';
import { buildRequestConfig } from '../../utils.ts';

export class ClientAPI extends EntityAPI<Client, ClientCreatePayload, ClientUpdatePayload> implements IClientAPI {
    constructor(context?: BaseAPIContext) {
        super('clients', context);
    }

    getStats(query: EntityStatsQuery<Client> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, this.path, query, options);
    }

    createOrUpdate(
        idOrName: string,
        data: ClientSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Client>> {
        return createOrUpdateEntity(this.client, this.path, idOrName, data, options);
    }

    async rotateSecret(
        id: Client['id'],
        data: ClientSecretRotatePayload = {},
        options?: APIRequestOptions,
    ): Promise<ClientSecretRotateResponse> {
        const response = await this.client.post(`clients/${encodePathSegment(id)}/secret`, data, buildRequestConfig(options));

        return response.data;
    }
}
