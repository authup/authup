/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { ClientCertificateIdentity } from '@authup/core-kit';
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
    ClientCertificateIdentityCreatePayload,
    IClientCertificateIdentityAPI,
} from './types.ts';

export class ClientCertificateIdentityAPI extends BaseAPI implements IClientCertificateIdentityAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'client-certificate-identities', options);
    }

    getMany(
        data?: EntityQueryInput<ClientCertificateIdentity>,
        options?: APIRequestOptions,
    ): Promise<EntityCollectionResponse<ClientCertificateIdentity>> {
        return getEntityCollection(this.client, 'client-certificate-identities', data, options);
    }

    getOne(
        id: ClientCertificateIdentity['id'],
        record?: EntityQueryInput<ClientCertificateIdentity>,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<ClientCertificateIdentity>> {
        return getEntity(this.client, 'client-certificate-identities', id, record, options);
    }

    delete(id: ClientCertificateIdentity['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<ClientCertificateIdentity>> {
        return deleteEntity(this.client, 'client-certificate-identities', id, options);
    }

    create(
        data: ClientCertificateIdentityCreatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<ClientCertificateIdentity>> {
        return createEntityVerbatim(this.client, 'client-certificate-identities', data, options);
    }
}
