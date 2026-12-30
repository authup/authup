/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TrustAnchor } from '@authup/core-kit';
import { EntityAPI } from '../../entity-api.ts';
import { getEntityStats } from '../../entity-request.ts';
import type { EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type { APIRequestOptions, BaseAPIContext } from '../../types-base.ts';
import type { ITrustAnchorAPI, TrustAnchorCreatePayload, TrustAnchorUpdatePayload } from './types.ts';

export class TrustAnchorAPI extends EntityAPI<TrustAnchor, TrustAnchorCreatePayload, TrustAnchorUpdatePayload> implements ITrustAnchorAPI {
    constructor(context?: BaseAPIContext) {
        super('trust-anchors', context);
    }

    getStats(query: EntityStatsQuery<TrustAnchor> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, this.path, query, options);
    }
}
