/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import { buildQueryString, encodePathSegment } from '../../../helpers/index.ts';
import type { ClientCertificateIdentity } from '@authup/core-kit';
import { BaseAPI } from '../../base.ts';
import type { EntitySchemaResponse } from '../../stats/index.ts';
import type { APIRequestOptions, EntityCollectionResponse, EntityRecordResponse } from '../../types-base.ts';
import type {
    ClientCertificateIdentityCreatePayload,
    IClientCertificateIdentityAPI,
} from './types.ts';
import { buildRequestConfig } from '../../utils.ts';

export class ClientCertificateIdentityAPI extends BaseAPI implements IClientCertificateIdentityAPI {
    async getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        const response = await this.client.get('client-certificate-identities/@schema', buildRequestConfig(options));

        return response.data;
    }

    async getMany(
        data?: EntityQueryInput<ClientCertificateIdentity>,
        options?: APIRequestOptions,
    ): Promise<EntityCollectionResponse<ClientCertificateIdentity>> {
        const response = await this.client.get(`client-certificate-identities${buildQueryString(data)}`, buildRequestConfig(options));

        return response.data;
    }

    async getOne(
        id: ClientCertificateIdentity['id'],
        record?: EntityQueryInput<ClientCertificateIdentity>,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<ClientCertificateIdentity>> {
        const response = await this.client.get(`client-certificate-identities/${encodePathSegment(id)}${buildQueryString(record)}`, buildRequestConfig(options));

        return response.data;
    }

    async delete(id: ClientCertificateIdentity['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<ClientCertificateIdentity>> {
        const response = await this.client.delete(`client-certificate-identities/${encodePathSegment(id)}`, buildRequestConfig(options));

        return response.data;
    }

    async create(
        data: ClientCertificateIdentityCreatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<ClientCertificateIdentity>> {
        const response = await this.client.post('client-certificate-identities', data, buildRequestConfig(options));

        return response.data;
    }
}
