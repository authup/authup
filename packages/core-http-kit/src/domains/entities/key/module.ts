/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { encodePathSegment } from '../../../helpers/index.ts';
import type { Key } from '@authup/core-kit';
import { EntityAPI } from '../../entity-api.ts';
import { getEntityStats } from '../../entity-request.ts';
import type { EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type { APIRequestOptions, BaseAPIContext, EntityRecordResponse } from '../../types-base.ts';
import type {
    IKeyAPI,
    KeyCreatePayload,
    KeyDeleteOptions,
    KeyUpdatePayload,
} from './types.ts';
import { buildRequestConfig } from '../../utils.ts';

export class KeyAPI extends EntityAPI<Key, KeyCreatePayload, KeyUpdatePayload> implements IKeyAPI {
    constructor(context?: BaseAPIContext) {
        super('keys', context);
    }

    getStats(query: EntityStatsQuery<Key> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, this.path, query, options);
    }

    async delete(id: Key['id'], options?: KeyDeleteOptions): Promise<EntityRecordResponse<Key>> {
        const response = await this.client.delete(`keys/${encodePathSegment(id)}${options && options.force ? '?force=true' : ''}`, buildRequestConfig(options));

        return response.data;
    }
}
