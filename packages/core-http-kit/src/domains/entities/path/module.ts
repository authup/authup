/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { Path } from '@authup/core-kit';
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
    IPathAPI,
    PathCreatePayload,
    PathUpdatePayload,
} from './types.ts';

export class PathAPI extends BaseAPI implements IPathAPI {
    getStats(query: EntityStatsQuery<Path> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, 'paths', query, options);
    }

    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'paths', options);
    }

    getMany(data?: EntityQueryInput<Path>, options?: APIRequestOptions): Promise<EntityCollectionResponse<Path>> {
        return getEntityCollection(this.client, 'paths', data, options);
    }

    getOne(id: Path['id'], record?: EntityQueryInput<Path>, options?: APIRequestOptions): Promise<EntityRecordResponse<Path>> {
        return getEntity(this.client, 'paths', id, record, options);
    }

    delete(id: Path['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<Path>> {
        return deleteEntity(this.client, 'paths', id, options);
    }

    create(data: PathCreatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Path>> {
        return createEntity(this.client, 'paths', data, options);
    }

    update(id: Path['id'], data: PathUpdatePayload, options?: APIRequestOptions): Promise<EntityRecordResponse<Path>> {
        return updateEntity(this.client, 'paths', id, data, options);
    }
}
