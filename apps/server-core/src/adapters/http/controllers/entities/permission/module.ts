/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    EntityCollectionResponse,
    EntityRecordResponse,
    EntityStatsResponse,
    PermissionAPICheckResponse,
    PermissionCreatePayload,
    PermissionSavePayload,
    PermissionUpdatePayload,
} from '@authup/core-http-kit';
import type { Permission } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { serializeError } from '@authup/errors';
import {
    DBody,
    DConsumes,
    DContext,
    DController,
    DDelete,
    DGet,
    DPath,
    DPost,
    DPut,
    DReturns,
    DStatus,
    DTags,
} from '@routup/decorators';
import type { IAppEvent } from 'routup';
import { useRequestQuery } from '@routup/basic/query';
import type {
    IEntityStatsService,
    IPermissionCheckerService,
    IPermissionService,
} from '../../../../../core/index.ts';
import {
    RECORD_QUERY_PARAMETERS,
    STATS_QUERY_PARAMETERS,
    describeQuerySchema,
    permissionSchema,
} from '../../../../../core/index.ts';
import { DQuerySchema } from '../../../decorators/index.ts';
import { ForceLoggedInMiddleware } from '../../../middleware/index.ts';
import {
    applyRouteRealmIdToBody,
    buildActorContext,
    getRequestClientId,
    getRequestRealmId,
} from '../../../request/index.ts';
import { serveEntityStats } from '../stats.ts';

export type PermissionControllerContext = {
    statsService: IEntityStatsService,
    service: IPermissionService,
    checkerService: IPermissionCheckerService,
};

@DTags('permission')
@DConsumes('application/json', 'application/x-www-form-urlencoded')
@DController(['/permissions', '/realms/:realmId/permissions'])
export class PermissionController {
    protected service: IPermissionService;

    protected checkerService: IPermissionCheckerService;

    protected statsService: IEntityStatsService;

    constructor(ctx: PermissionControllerContext) {
        this.statsService = ctx.statsService;
        this.service = ctx.service;
        this.checkerService = ctx.checkerService;
    }

    /**
     * Declared before the record read on purpose: `/:id` would otherwise
     * take the `@stats` segment as an id.
     */
    @DQuerySchema(EntityType.PERMISSION, 'stats')
    @DGet('/@stats', [ForceLoggedInMiddleware])
    async getStats(
        @DContext() event: IAppEvent,
    ): Promise<EntityStatsResponse> {
        return serveEntityStats(
            event,
            this.statsService,
            describeQuerySchema(permissionSchema, STATS_QUERY_PARAMETERS),
        );
    }

    @DQuerySchema(EntityType.PERMISSION, 'collection')
    @DGet('', [ForceLoggedInMiddleware])
    async getMany(
        @DContext() event: IAppEvent,
    ): Promise<EntityCollectionResponse<Permission>> {
        const actor = buildActorContext(event);
        const {
            data,
            meta,
        } = await this.service.getMany(useRequestQuery(event), actor);

        return {
            data,
            meta: {
                ...meta,
                schema: describeQuerySchema(permissionSchema),
            },
        };
    }

    @DPost('', [ForceLoggedInMiddleware])
    @DStatus(201)
    async add(
        @DBody() data: PermissionCreatePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Permission>> {
        applyRouteRealmIdToBody(event, data);

        const actor = buildActorContext(event);
        const entity = await this.service.create(data, actor);

        return { data: entity, meta: {} };
    }

    @DPost('/:id/check', [ForceLoggedInMiddleware])
    @DStatus(202)
    async check(
        @DPath('id') id: string,
        @DBody() data: any,
        @DContext() event: IAppEvent,
    ): Promise<PermissionAPICheckResponse> {
        // the checker evaluates the data on its own evaluator: the actor's identity
        // is the one policies see, and its grants are scope-gated (#3604)
        const actor = buildActorContext(event);
        const result = await this.checkerService.safeCheck(
            id,
            data,
            actor,
            {
                realmKey: getRequestRealmId(event),
                clientKey: getRequestClientId(event),
            },
        );

        if (result.success) {
            return { status: 'success' };
        }

        return {
            status: 'error',
            data: serializeError(result.error),
        };
    }

    @DQuerySchema(EntityType.PERMISSION, 'record')
    @DGet('/:id', [ForceLoggedInMiddleware])
    async get(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Permission>> {
        const actor = buildActorContext(event);
        const entity = await this.service.getOne(
            id,
            actor,
            {
                realmKey: getRequestRealmId(event),
                clientKey: getRequestClientId(event),
            },
        );

        return { data: entity, meta: { schema: describeQuerySchema(permissionSchema, RECORD_QUERY_PARAMETERS) } };
    }

    @DPost('/:id', [ForceLoggedInMiddleware])
    @DStatus(202)
    async edit(
        @DPath('id') id: string,
        @DBody() data: PermissionUpdatePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Permission>> {
        applyRouteRealmIdToBody(event, data);

        const actor = buildActorContext(event);
        const entity = await this.service.update(
            id,
            data,
            actor,
        );

        return { data: entity, meta: {} };
    }

    @DPut('/:id', [ForceLoggedInMiddleware])
    @DStatus(201)
    @DReturns<EntityRecordResponse<Permission>>(202)
    async put(
        @DPath('id') id: string,
        @DBody() data: PermissionSavePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Permission>> {
        applyRouteRealmIdToBody(event, data);

        const actor = buildActorContext(event);
        const {
            entity,
            created,
        } = await this.service.save(
            id || undefined,
            data,
            actor,
        );

        event.response.status = created ? 201 : 202;

        return { data: entity, meta: {} };
    }

    @DDelete('/:id', [ForceLoggedInMiddleware])
    @DStatus(202)
    async drop(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Permission>> {
        const actor = buildActorContext(event);
        const entity = await this.service.delete(id, actor);

        return { data: entity, meta: {} };
    }
}
