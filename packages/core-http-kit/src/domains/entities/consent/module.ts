/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { Consent } from '@authup/core-kit';
import { BaseAPI } from '../../base.ts';
import {
    deleteEntity,
    getEntity,
    getEntityCollection,
    getEntitySchema,
} from '../../entity-request.ts';
import type { EntitySchemaResponse } from '../../stats/index.ts';
import type { APIRequestOptions, EntityCollectionResponse, EntityRecordResponse } from '../../types-base.ts';
import type { IConsentAPI } from './types.ts';

export class ConsentAPI extends BaseAPI implements IConsentAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'consents', options);
    }

    getMany(data?: EntityQueryInput<Consent>, options?: APIRequestOptions): Promise<EntityCollectionResponse<Consent>> {
        return getEntityCollection(this.client, 'consents', data, options);
    }

    getOne(id: Consent['id'], record?: EntityQueryInput<Consent>, options?: APIRequestOptions): Promise<EntityRecordResponse<Consent>> {
        return getEntity(this.client, 'consents', id, record, options);
    }

    delete(id: Consent['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<Consent>> {
        return deleteEntity(this.client, 'consents', id, options);
    }
}
