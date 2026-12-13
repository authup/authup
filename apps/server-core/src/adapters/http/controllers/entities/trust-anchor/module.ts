/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    EntityCollectionResponse,
    EntityRecordResponse,
    EntityStatsResponse,
    TrustAnchorCreatePayload,
    TrustAnchorUpdatePayload,
} from '@authup/core-http-kit';
import type { TrustAnchor } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { useRequestQuery } from '@routup/basic/query';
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
import type { IEntityStatsService, ITrustAnchorService  } from '../../../../../core/index.ts';
import {
    RECORD_QUERY_PARAMETERS,
    STATS_QUERY_PARAMETERS,
    describeQuerySchema,
    trustAnchorSchema,
} from '../../../../../core/index.ts';
import { DQuerySchema } from '../../../decorators/index.ts';
import { ForceLoggedInMiddleware } from '../../../middleware/index.ts';
import {
    applyRouteRealmIdToBody,
    buildActorContext,
    getRequestRealmId,
} from '../../../request/index.ts';
import { serveEntityStats } from '../stats.ts';

export type TrustAnchorControllerContext = {
    statsService: IEntityStatsService,
    service: ITrustAnchorService,
};

@DTags('trust-anchor')
@DConsumes('application/json', 'application/x-www-form-urlencoded')
@DController(['/trust-anchors', '/realms/:realmId/trust-anchors'])
export class TrustAnchorController {
    protected service: ITrustAnchorService;

    protected statsService: IEntityStatsService;

    constructor(ctx: TrustAnchorControllerContext) {
        this.statsService = ctx.statsService;
        this.service = ctx.service;
    }

    /**
     * Declared before the record read on purpose: `/:id` would otherwise
     * take the `@stats` segment as an id.
     */
    @DQuerySchema(EntityType.TRUST_ANCHOR, 'stats')
    @DGet('/@stats', [ForceLoggedInMiddleware])
    async getStats(
        @DContext() event: IAppEvent,
    ): Promise<EntityStatsResponse> {
        return serveEntityStats(
            event,
            this.statsService,
            describeQuerySchema(trustAnchorSchema, STATS_QUERY_PARAMETERS),
        );
    }

    @DQuerySchema(EntityType.TRUST_ANCHOR, 'collection')
    @DGet('', [ForceLoggedInMiddleware])
    async getMany(
        @DContext() event: IAppEvent,
    ): Promise<EntityCollectionResponse<TrustAnchor>> {
        const actor = buildActorContext(event);

        const { data, meta } = await this.service.getMany(useRequestQuery(event), actor, { realmId: getRequestRealmId(event) });

        return {
            data,
            meta: {
                ...meta,
                schema: describeQuerySchema(trustAnchorSchema),
            },
        };
    }

    @DQuerySchema(EntityType.TRUST_ANCHOR, 'record')
    @DGet('/:id', [ForceLoggedInMiddleware])
    async getOne(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<TrustAnchor>> {
        const actor = buildActorContext(event);

        const entity = await this.service.getOne(id, actor, { realmKey: getRequestRealmId(event) });

        return { data: entity, meta: { schema: describeQuerySchema(trustAnchorSchema, RECORD_QUERY_PARAMETERS) } };
    }

    @DPost('', [ForceLoggedInMiddleware])
    @DStatus(201)
    async add(
        @DBody() data: TrustAnchorCreatePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<TrustAnchor>> {
        applyRouteRealmIdToBody(event, data);

        const actor = buildActorContext(event);
        const entity = await this.service.create(data, actor);

        return { data: entity, meta: {} };
    }

    @DPost('/:id', [ForceLoggedInMiddleware])
    async edit(
        @DPath('id') id: string,
        @DBody() data: TrustAnchorUpdatePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<TrustAnchor>> {
        const actor = buildActorContext(event);

        const entity = await this.service.update(id, data, actor, { realmKey: getRequestRealmId(event) });

        return { data: entity, meta: {} };
    }

    @DDelete('/:id', [ForceLoggedInMiddleware])
    @DStatus(202)
    async drop(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<TrustAnchor>> {
        const actor = buildActorContext(event);
        const entity = await this.service.delete(id, actor);

        return { data: entity, meta: {} };
    }
}
