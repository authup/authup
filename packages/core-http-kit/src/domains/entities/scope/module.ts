/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { Scope } from '@authup/core-kit';
import { BaseAPI } from '../../base.ts';
import {
    createEntity,
    createOrUpdateEntity,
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
    IScopeAPI,
    ScopeCreatePayload,
    ScopeSavePayload,
    ScopeUpdatePayload,
} from './types.ts';

export class ScopeAPI extends BaseAPI implements IScopeAPI {
    getStats(query: EntityStatsQuery<Scope> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, 'scopes', query, options);
    }

    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'scopes', options);
    }

    getMany(data?: EntityQueryInput<Scope>, options?: APIRequestOptions): Promise<EntityCollectionResponse<Scope>> {
        return getEntityCollection(this.client, 'scopes', data, options);
    }

    getOne(id: Scope['id'], record?: EntityQueryInput<Scope>, options?: APIRequestOptions): Promise<EntityRecordResponse<Scope>> {
        return getEntity(this.client, 'scopes', id, record, options);
    }

    delete(id: Scope['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<Scope>> {
        return deleteEntity(this.client, 'scopes', id, options);
    }

    create(data: ScopeCreatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Scope>> {
        return createEntity(this.client, 'scopes', data, options);
    }

    update(id: Scope['id'], data: ScopeUpdatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Scope>> {
        return updateEntity(this.client, 'scopes', id, data, options);
    }

    createOrUpdate(
        idOrName: string,
        data: ScopeSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Scope>> {
        return createOrUpdateEntity(this.client, 'scopes', idOrName, data, options);
    }
}
