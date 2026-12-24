/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TrustAnchor } from '@authup/core-kit';
import type { EntityQueryInput } from '../../../helpers/index.ts';
import { BaseAPI } from '../../base.ts';
import {
    createEntity,
    deleteEntity,
    getEntity,
    getEntityCollection,
    getEntitySchema,
    getEntityStats,
    updateEntity,
} from '../../entity-request.ts';
import type { EntitySchemaResponse, EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type { APIRequestOptions, EntityCollectionResponse, EntityRecordResponse } from '../../types-base.ts';
import type {
    ITrustAnchorAPI,
    TrustAnchorCreatePayload,
    TrustAnchorUpdatePayload,
} from './types.ts';

export class TrustAnchorAPI extends BaseAPI implements ITrustAnchorAPI {
    getStats(query: EntityStatsQuery<TrustAnchor> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, 'trust-anchors', query, options);
    }

    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'trust-anchors', options);
    }

    getMany(data?: EntityQueryInput<TrustAnchor>, options?: APIRequestOptions): Promise<EntityCollectionResponse<TrustAnchor>> {
        return getEntityCollection(this.client, 'trust-anchors', data, options);
    }

    getOne(id: TrustAnchor['id'], record?: EntityQueryInput<TrustAnchor>, options?: APIRequestOptions): Promise<EntityRecordResponse<TrustAnchor>> {
        return getEntity(this.client, 'trust-anchors', id, record, options);
    }

    create(data: TrustAnchorCreatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<TrustAnchor>> {
        return createEntity(this.client, 'trust-anchors', data, options);
    }

    update(id: TrustAnchor['id'], data: TrustAnchorUpdatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<TrustAnchor>> {
        return updateEntity(this.client, 'trust-anchors', id, data, options);
    }

    delete(id: TrustAnchor['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<TrustAnchor>> {
        return deleteEntity(this.client, 'trust-anchors', id, options);
    }
}
