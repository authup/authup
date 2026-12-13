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
    PolicyAPICheckResponse,
    PolicyCreatePayload,
    PolicyResponse,
    PolicySavePayload,
    PolicyTypeCollectionResponse,
    PolicyUpdatePayload,
} from '@authup/core-http-kit';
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
import { useRequestQuery } from '@routup/basic/query';
import type { IAppEvent } from 'routup';
import type {
    IEntityStatsService,
    IPolicyCheckerService,
    IPolicyService,
} from '../../../../../core/index.ts';
import {
    RECORD_QUERY_PARAMETERS,
    STATS_QUERY_PARAMETERS,
    describeQuerySchema,
    policySchema,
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

export type PolicyControllerContext = {
    statsService: IEntityStatsService,
    service: IPolicyService,
    checkerService: IPolicyCheckerService,
};

@DTags('policy')
@DConsumes('application/json', 'application/x-www-form-urlencoded')
@DController(['/policies', '/realms/:realmId/policies'])
export class PolicyController {
    protected service: IPolicyService;

    protected checkerService: IPolicyCheckerService;

    protected statsService: IEntityStatsService;

    constructor(ctx: PolicyControllerContext) {
        this.statsService = ctx.statsService;
        this.service = ctx.service;
        this.checkerService = ctx.checkerService;
    }

    /**
     * Declared before the record read on purpose: `/:id` would otherwise
     * take the `@stats` segment as an id.
     */
    @DQuerySchema(EntityType.POLICY, 'stats')
    @DGet('/@stats', [])
    async getStats(
        @DContext() event: IAppEvent,
    ): Promise<EntityStatsResponse> {
        return serveEntityStats(
            event,
            this.statsService,
            describeQuerySchema(policySchema, STATS_QUERY_PARAMETERS),
        );
    }

    /**
     * Declared before the record read for the same reason as `@stats`.
     */
    @DGet('/@types', [])
    async getTypes(
        @DContext() event: IAppEvent,
    ): Promise<PolicyTypeCollectionResponse> {
        const data = await this.service.getTypes(buildActorContext(event));

        return { data, meta: { total: data.length } };
    }

    @DQuerySchema(EntityType.POLICY, 'collection')
    @DGet('', [])
    async getMany(
        @DContext() event: IAppEvent,
    ): Promise<EntityCollectionResponse<PolicyResponse>> {
        const actor = buildActorContext(event);
        const {
            data,
            meta,
        } = await this.service.getMany(useRequestQuery(event), actor);

        return {
            data,
            meta: {
                ...meta,
                schema: describeQuerySchema(policySchema),
            },
        };
    }

    @DQuerySchema(EntityType.POLICY, 'record')
    @DGet('/:id/expanded', [])
    async getOneExpanded(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<PolicyResponse>> {
        return this.getOne(id, event, { expanded: true });
    }

    @DQuerySchema(EntityType.POLICY, 'record')
    @DGet('/:id', [])
    async getOne(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
        options: { expanded?: boolean } = {},
    ): Promise<EntityRecordResponse<PolicyResponse>> {
        const actor = buildActorContext(event);
        const entity = await this.service.getOne(
            id,
            actor,
            {
                expanded: options.expanded === true,
                realmKey: getRequestRealmId(event),
                clientKey: getRequestClientId(event),
            },
        );

        return { data: entity, meta: { schema: describeQuerySchema(policySchema, RECORD_QUERY_PARAMETERS) } };
    }

    @DPost('/:id/check', [ForceLoggedInMiddleware])
    @DStatus(202)
    async check(
        @DPath('id') id: string,
        @DBody() data: any,
        @DContext() event: IAppEvent,
    ): Promise<PolicyAPICheckResponse> {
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

    @DPost('/:id', [ForceLoggedInMiddleware])
    @DStatus(202)
    async update(
        @DPath('id') id: string,
        @DBody() data: PolicyUpdatePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<PolicyResponse>> {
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
    @DReturns<EntityRecordResponse<PolicyResponse>>(202)
    async replace(
        @DPath('id') id: string,
        @DBody() data: PolicySavePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<PolicyResponse>> {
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
    ): Promise<EntityRecordResponse<PolicyResponse>> {
        const actor = buildActorContext(event);
        const entity = await this.service.delete(id, actor);

        return { data: entity, meta: {} };
    }

    @DPost('', [ForceLoggedInMiddleware])
    @DStatus(201)
    async create(
        @DBody() data: PolicyCreatePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<PolicyResponse>> {
        applyRouteRealmIdToBody(event, data);

        const actor = buildActorContext(event);
        const entity = await this.service.create(data, actor);

        return { data: entity, meta: {} };
    }
}
