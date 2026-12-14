/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    DBody,
    DConsumes,
    DContext,
    DController,
    DDelete,
    DGet,
    DPath,
    DPost,
    DStatus,
    DTags,
} from '@routup/decorators';
import type { IAppEvent } from 'routup';
import { useRequestQuery } from '@routup/basic/query';
import type {
    EntityCollectionResponse,
    EntityRecordResponse,
    EntityStatsResponse,
    KeyCreatePayload,
    KeyUpdatePayload,
} from '@authup/core-http-kit';
import type { Key } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import type { IEntityStatsService, IKeyService  } from '../../../../../core/index.ts';
import {
    RECORD_QUERY_PARAMETERS,
    STATS_QUERY_PARAMETERS,
    describeQuerySchema,
    keySchema,
} from '../../../../../core/index.ts';
import { DQuerySchema } from '../../../decorators/index.ts';
import { ForceLoggedInMiddleware } from '../../../middleware/index.ts';
import {
    applyRouteRealmIdToBody,
    buildActorContext,
    getRequestRealmId,
} from '../../../request/index.ts';
import { serveEntityStats } from '../stats.ts';

export type KeyControllerContext = {
    statsService: IEntityStatsService,
    service: IKeyService,
};

@DTags('key')
@DConsumes('application/json', 'application/x-www-form-urlencoded')
@DController(['/keys', '/realms/:realmId/keys'])
export class KeyController {
    protected service: IKeyService;

    protected statsService: IEntityStatsService;

    constructor(ctx: KeyControllerContext) {
        this.statsService = ctx.statsService;
        this.service = ctx.service;
    }

    /**
     * Declared before the record read on purpose: `/:id` would otherwise
     * take the `@stats` segment as an id.
     */
    @DQuerySchema(EntityType.KEY, 'stats')
    @DGet('/@stats', [ForceLoggedInMiddleware])
    async getStats(
        @DContext() event: IAppEvent,
    ): Promise<EntityStatsResponse> {
        return serveEntityStats(
            event,
            this.statsService,
            describeQuerySchema(keySchema, STATS_QUERY_PARAMETERS),
        );
    }

    @DQuerySchema(EntityType.KEY, 'collection')
    @DGet('', [ForceLoggedInMiddleware])
    async getMany(
        @DContext() event: IAppEvent,
    ): Promise<EntityCollectionResponse<Key>> {
        const actor = buildActorContext(event);

        const { data, meta } = await this.service.getMany(useRequestQuery(event), actor, { realmId: getRequestRealmId(event) });

        return {
            data,
            meta: {
                ...meta,
                schema: describeQuerySchema(keySchema),
            },
        };
    }

    @DQuerySchema(EntityType.KEY, 'record')
    @DGet('/:id', [ForceLoggedInMiddleware])
    async getOne(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Key>> {
        const actor = buildActorContext(event);

        const entity = await this.service.getOne(id, actor, { realmKey: getRequestRealmId(event) });

        return { data: entity, meta: { schema: describeQuerySchema(keySchema, RECORD_QUERY_PARAMETERS) } };
    }

    @DPost('', [ForceLoggedInMiddleware])
    @DStatus(201)
    async add(
        @DBody() data: KeyCreatePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Key>> {
        applyRouteRealmIdToBody(event, data);

        const actor = buildActorContext(event);
        const entity = await this.service.create(data, actor);

        return { data: entity, meta: {} };
    }

    @DPost('/:id', [ForceLoggedInMiddleware])
    async edit(
        @DPath('id') id: string,
        @DBody() data: KeyUpdatePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Key>> {
        const actor = buildActorContext(event);

        const entity = await this.service.update(id, data, actor, { realmKey: getRequestRealmId(event) });

        return { data: entity, meta: {} };
    }

    @DDelete('/:id', [ForceLoggedInMiddleware])
    @DStatus(202)
    async drop(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Key>> {
        const actor = buildActorContext(event);

        const query = useRequestQuery(event);
        const force = query.force === 'true' || query.force === '1';

        const entity = await this.service.delete(id, actor, { force });

        return { data: entity, meta: {} };
    }
}
