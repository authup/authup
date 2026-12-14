/*
 * Copyright (c) 2022.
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
    DPut,
    DReturns,
    DStatus,
    DTags,
} from '@routup/decorators';
import type { IAppEvent } from 'routup';
import { useRequestQuery } from '@routup/basic/query';
import type {
    EntityCollectionResponse,
    EntityRecordResponse,
    EntityStatsResponse,
    RoleCreatePayload,
    RoleSavePayload,
    RoleUpdatePayload,
} from '@authup/core-http-kit';
import type { Role } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import type { IEntityStatsService, IRoleService  } from '../../../../../core/index.ts';
import {
    RECORD_QUERY_PARAMETERS,
    STATS_QUERY_PARAMETERS,
    describeQuerySchema,
    roleSchema,
} from '../../../../../core/index.ts';
import { DQuerySchema } from '../../../decorators/index.ts';
import { ForceLoggedInMiddleware } from '../../../middleware/index.ts';
import { buildActorContext, getRequestClientId, getRequestRealmId } from '../../../request/index.ts';
import { serveEntityStats } from '../stats.ts';

export type RoleControllerContext = {
    statsService: IEntityStatsService,
    service: IRoleService,
};

@DTags('role')
@DConsumes('application/json', 'application/x-www-form-urlencoded')
@DController('/roles')
export class RoleController {
    protected service: IRoleService;

    protected statsService: IEntityStatsService;

    constructor(ctx: RoleControllerContext) {
        this.statsService = ctx.statsService;
        this.service = ctx.service;
    }

    /**
     * Declared before the record read on purpose: `/:id` would otherwise
     * take the `@stats` segment as an id.
     */
    @DQuerySchema(EntityType.ROLE, 'stats')
    @DGet('/@stats', [ForceLoggedInMiddleware])
    async getStats(
        @DContext() event: IAppEvent,
    ): Promise<EntityStatsResponse> {
        return serveEntityStats(
            event,
            this.statsService,
            describeQuerySchema(roleSchema, STATS_QUERY_PARAMETERS),
        );
    }

    @DQuerySchema(EntityType.ROLE, 'collection')
    @DGet('', [ForceLoggedInMiddleware])
    async getMany(@DContext() event: IAppEvent): Promise<EntityCollectionResponse<Role>> {
        const actor = buildActorContext(event);
        const { data, meta } = await this.service.getMany(useRequestQuery(event), actor);

        return { data, meta: { ...meta, schema: describeQuerySchema(roleSchema) } };
    }

    @DPost('', [ForceLoggedInMiddleware])
    @DStatus(201)
    async add(@DBody() data: RoleCreatePayload, @DContext() event: IAppEvent): Promise<EntityRecordResponse<Role>> {
        const actor = buildActorContext(event);
        const entity = await this.service.create(data, actor);

        return { data: entity, meta: {} };
    }

    @DQuerySchema(EntityType.ROLE, 'record')
    @DGet('/:id', [ForceLoggedInMiddleware])
    async get(@DPath('id') id: string, @DContext() event: IAppEvent): Promise<EntityRecordResponse<Role>> {
        const actor = buildActorContext(event);
        const entity = await this.service.getOne(id, actor, {
            realmKey: getRequestRealmId(event),
            clientKey: getRequestClientId(event),
        });

        return { data: entity, meta: { schema: describeQuerySchema(roleSchema, RECORD_QUERY_PARAMETERS) } };
    }

    @DPost('/:id', [ForceLoggedInMiddleware])
    @DStatus(202)
    async edit(
        @DPath('id') id: string,
        @DBody() data: RoleUpdatePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Role>> {
        const actor = buildActorContext(event);
        const entity = await this.service.update(id, data, actor);

        return { data: entity, meta: {} };
    }

    @DPut('/:id', [ForceLoggedInMiddleware])
    @DStatus(201)
    @DReturns<EntityRecordResponse<Role>>(202)
    async put(
        @DPath('id') id: string,
        @DBody() data: RoleSavePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Role>> {
        const actor = buildActorContext(event);
        const { entity, created } = await this.service.save(id || undefined, data, actor);

        event.response.status = created ? 201 : 202;

        return { data: entity, meta: {} };
    }

    @DDelete('/:id', [ForceLoggedInMiddleware])
    @DStatus(202)
    async drop(@DPath('id') id: string, @DContext() event: IAppEvent): Promise<EntityRecordResponse<Role>> {
        const actor = buildActorContext(event);
        const entity = await this.service.delete(id, actor);

        return { data: entity, meta: {} };
    }
}
