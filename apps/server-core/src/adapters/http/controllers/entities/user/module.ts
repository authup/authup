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
    EffectivePermissionsResponse,
    EntityCollectionResponse,
    EntityRecordResponse,
    EntityStatsResponse,
    UserCreatePayload,
    UserSavePayload,
    UserUpdatePayload,
} from '@authup/core-http-kit';
import type { User } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import type { IEffectivePermissionService, IEntityStatsService, IUserService } from '../../../../../core/index.ts';
import {
    RECORD_QUERY_PARAMETERS,
    STATS_QUERY_PARAMETERS,
    describeQuerySchema,
    userSchema,
} from '../../../../../core/index.ts';
import { DQuerySchema } from '../../../decorators/index.ts';
import { ForceLoggedInMiddleware } from '../../../middleware/index.ts';
import {
    applyRouteRealmIDToBody,
    buildActorContext,
    getRequestRealmID,
} from '../../../request/index.ts';
import { isSelfToken } from '../../../../../utils/index.ts';
import { serveEntityStats } from '../stats.ts';

export type UserControllerContext = {
    effectivePermissionService: IEffectivePermissionService,
    statsService: IEntityStatsService,
    service: IUserService,
};

@DTags('user')
@DConsumes('application/json', 'application/x-www-form-urlencoded')
@DController(['/users', '/realms/:realmId/users'])
export class UserController {
    protected service: IUserService;

    protected statsService: IEntityStatsService;

    protected effectivePermissionService: IEffectivePermissionService;

    constructor(ctx: UserControllerContext) {
        this.effectivePermissionService = ctx.effectivePermissionService;
        this.statsService = ctx.statsService;
        this.service = ctx.service;
    }

    /**
     * Declared before the record read on purpose: `/:id` would otherwise
     * take the `@stats` segment as an id.
     */
    @DQuerySchema(EntityType.USER, 'stats')
    @DGet('/@stats', [ForceLoggedInMiddleware])
    async getStats(
        @DContext() event: IAppEvent,
    ): Promise<EntityStatsResponse> {
        return serveEntityStats(
            event,
            this.statsService,
            describeQuerySchema(userSchema, STATS_QUERY_PARAMETERS),
        );
    }

    @DQuerySchema(EntityType.USER, 'collection')
    @DGet('', [ForceLoggedInMiddleware])
    async getMany(
        @DContext() event: IAppEvent,
    ): Promise<EntityCollectionResponse<User>> {
        const actor = buildActorContext(event);
        const {
            data,
            meta,
        } = await this.service.getMany(useRequestQuery(event), actor);

        return {
            data,
            meta: {
                ...meta,
                schema: describeQuerySchema(userSchema),
            },
        };
    }

    @DGet('/:id/permissions/@effective', [ForceLoggedInMiddleware])
    async getEffectivePermissions(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<EffectivePermissionsResponse> {
        const actor = buildActorContext(event);
        let subjectId = id;

        if (
            isSelfToken(subjectId) &&
            actor.identity &&
            actor.identity.type === 'user'
        ) {
            subjectId = actor.identity.data.id;
        }

        const data = await this.effectivePermissionService.getFor({ type: 'user', id: subjectId }, actor);

        return { data, meta: { total: data.length } };
    }

    @DQuerySchema(EntityType.USER, 'record')
    @DGet('/:id', [ForceLoggedInMiddleware])
    async get(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<User>> {
        const actor = buildActorContext(event);
        let paramId = id;

        if (
            isSelfToken(paramId) &&
            actor.identity &&
            actor.identity.type === 'user'
        ) {
            paramId = actor.identity.data.id;
        }

        const entity = await this.service.getOne(
            paramId,
            actor,
            useRequestQuery(event),
            getRequestRealmID(event),
        );

        return { data: entity, meta: { schema: describeQuerySchema(userSchema, RECORD_QUERY_PARAMETERS) } };
    }

    @DPost('', [ForceLoggedInMiddleware])
    @DStatus(201)
    async add(
        @DBody() data: UserCreatePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<User>> {
        applyRouteRealmIDToBody(event, data);

        const actor = buildActorContext(event);
        const entity = await this.service.create(data, actor);

        return { data: entity, meta: {} };
    }

    @DPost('/:id', [ForceLoggedInMiddleware])
    @DStatus(202)
    async edit(
        @DPath('id') id: string,
        @DBody() data: UserUpdatePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<User>> {
        applyRouteRealmIDToBody(event, data);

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
    @DReturns<EntityRecordResponse<User>>(202)
    async put(
        @DPath('id') id: string,
        @DBody() data: UserSavePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<User>> {
        applyRouteRealmIDToBody(event, data);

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
    ): Promise<EntityRecordResponse<User>> {
        const actor = buildActorContext(event);
        const entity = await this.service.delete(id, actor);

        return { data: entity, meta: {} };
    }
}
