/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Path } from '@authup/core-kit';
import { EntityAPI } from '../../entity-api.ts';
import { getEntityStats } from '../../entity-request.ts';
import type { EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type { APIRequestOptions, BaseAPIContext } from '../../types-base.ts';
import type { IPathAPI, PathCreatePayload, PathUpdatePayload } from './types.ts';

export class PathAPI extends EntityAPI<Path, PathCreatePayload, PathUpdatePayload> implements IPathAPI {
    constructor(context?: BaseAPIContext) {
        super('paths', context);
    }

    getStats(query: EntityStatsQuery<Path> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, this.path, query, options);
    }
}
