/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Scope } from '@authup/core-kit';
import { EntityAPI } from '../../entity-api.ts';
import { createOrUpdateEntity, getEntityStats } from '../../entity-request.ts';
import type { EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type { APIRequestOptions, BaseAPIContext, EntityRecordResponse } from '../../types-base.ts';
import type {
    IScopeAPI,
    ScopeCreatePayload,
    ScopeSavePayload,
    ScopeUpdatePayload,
} from './types.ts';

export class ScopeAPI extends EntityAPI<Scope, ScopeCreatePayload, ScopeUpdatePayload> implements IScopeAPI {
    constructor(context?: BaseAPIContext) {
        super('scopes', context);
    }

    getStats(query: EntityStatsQuery<Scope> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, this.path, query, options);
    }

    createOrUpdate(
        idOrName: string,
        data: ScopeSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<Scope>> {
        return createOrUpdateEntity(this.client, this.path, idOrName, data, options);
    }
}
