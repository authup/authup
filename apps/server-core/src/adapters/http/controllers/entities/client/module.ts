/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { OAuth2SubKind } from '@authup/specs';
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
import { EntityNotFoundError } from '@authup/errors';
import { isSelfToken } from '../../../../../utils/index.ts';
import type { Client } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import type { IAppEvent } from 'routup';
import { useRequestQuery } from '@routup/basic/query';
import type {
    ClientCreatePayload,
    ClientSavePayload,
    ClientSecretRotatePayload,
    ClientSecretRotateResponse,
    ClientUpdatePayload,
    EffectivePermissionsResponse,
    EntityCollectionResponse,
    EntityRecordResponse,
    EntityStatsResponse,
} from '@authup/core-http-kit';
import type {
    IClientRepository,
    IClientService,
    IEffectivePermissionService,
    IEntityStatsService,
} from '../../../../../core/index.ts';
import {
    OAuth2ScopeAttributesResolver,
    RECORD_QUERY_PARAMETERS,
    STATS_QUERY_PARAMETERS,
    clientSchema,
    describeQuerySchema,
} from '../../../../../core/index.ts';
import { DQuerySchema } from '../../../decorators/index.ts';
import { ForceLoggedInMiddleware } from '../../../middleware/index.ts';
import {
    applyRouteRealmIDToBody,
    buildActorContext,
    getRequestRealmID,
    useRequestIdentity,
    useRequestScopes,
} from '../../../request/index.ts';
import { serveEntityStats } from '../stats.ts';

export type ClientControllerContext = {
    effectivePermissionService: IEffectivePermissionService,
    statsService: IEntityStatsService,
    service: IClientService,
    repository: IClientRepository,
};

@DTags('oauth2')
@DConsumes('application/json', 'application/x-www-form-urlencoded')
@DController(['/clients', '/realms/:realmId/clients'])
export class ClientController {
    protected service: IClientService;

    protected repository: IClientRepository;

    protected statsService: IEntityStatsService;

    protected effectivePermissionService: IEffectivePermissionService;

    constructor(ctx: ClientControllerContext) {
        this.effectivePermissionService = ctx.effectivePermissionService;
        this.statsService = ctx.statsService;
        this.service = ctx.service;
        this.repository = ctx.repository;
    }

    /**
     * Declared before the record read on purpose: `/:id` would otherwise
     * take the `@stats` segment as an id.
     */
    @DQuerySchema(EntityType.CLIENT, 'stats')
    @DGet('/@stats', [])
    async getStats(
        @DContext() event: IAppEvent,
    ): Promise<EntityStatsResponse> {
        return serveEntityStats(
            event,
            this.statsService,
            describeQuerySchema(clientSchema, STATS_QUERY_PARAMETERS),
        );
    }

    @DQuerySchema(EntityType.CLIENT, 'collection')
    @DGet('', [])
    async getMany(
        @DContext() event: IAppEvent,
    ): Promise<EntityCollectionResponse<Client>> {
        const actor = buildActorContext(event);
        const {
            data,
            meta,
        } = await this.service.getMany(useRequestQuery(event), actor);

        return {
            data,
            meta: {
                ...meta,
                schema: describeQuerySchema(clientSchema),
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
            actor.identity.type === 'client'
        ) {
            subjectId = actor.identity.data.id;
        }

        const data = await this.effectivePermissionService.getFor({ type: 'client', id: subjectId }, actor);

        return { data, meta: { total: data.length } };
    }

    @DQuerySchema(EntityType.CLIENT, 'record')
    @DGet('/:id', [])
    async get(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Client>> {
        const identity = useRequestIdentity(event);

        let isMe = false;

        if (
            identity &&
            identity.type === 'client'
        ) {
            isMe = isSelfToken(id) || identity.id === id;
        }

        if (isMe) {
            const attributesResolver = new OAuth2ScopeAttributesResolver();
            const attributes = attributesResolver.resolveFor(OAuth2SubKind.CLIENT, useRequestScopes(event));

            const entity = await this.repository.findOneByIdOrName(
                identity!.id,
                getRequestRealmID(event),
            );

            if (!entity) {
                throw new EntityNotFoundError();
            }

            for (const attribute of attributes) {
                const attr = attribute as keyof Client;

                if (attr === 'secret') {
                    const withSecret = await this.repository.findOneWithSecret({ id: entity.id });

                    if (withSecret) {
                        entity.secret = withSecret.secret;
                        await this.service.revealSecret(entity);
                    }
                }
            }

            return { data: entity, meta: { schema: describeQuerySchema(clientSchema, RECORD_QUERY_PARAMETERS) } };
        }

        const actor = buildActorContext(event);
        const entity = await this.service.getOne(
            id,
            actor,
            useRequestQuery(event),
            getRequestRealmID(event),
        );

        return { data: entity, meta: { schema: describeQuerySchema(clientSchema, RECORD_QUERY_PARAMETERS) } };
    }

    @DPost('', [ForceLoggedInMiddleware])
    @DStatus(201)
    async add(
        @DBody() data: ClientCreatePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Client>> {
        applyRouteRealmIDToBody(event, data);

        const actor = buildActorContext(event);
        const entity = await this.service.create(data, actor);

        return { data: entity, meta: {} };
    }

    @DPost('/:id', [ForceLoggedInMiddleware])
    @DStatus(202)
    async edit(
        @DPath('id') id: string,
        @DBody() data: ClientUpdatePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Client>> {
        applyRouteRealmIDToBody(event, data);

        const actor = buildActorContext(event);
        const entity = await this.service.update(id, data, actor);

        return { data: entity, meta: {} };
    }

    @DPut('/:id', [ForceLoggedInMiddleware])
    @DStatus(201)
    @DReturns<EntityRecordResponse<Client>>(202)
    async put(
        @DPath('id') id: string,
        @DBody() data: ClientSavePayload,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Client>> {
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

    @DPost('/:id/secret', [ForceLoggedInMiddleware])
    async rotateSecret(
        @DPath('id') id: string,
        @DBody() data: ClientSecretRotatePayload,
        @DContext() event: IAppEvent,
    ): Promise<ClientSecretRotateResponse> {
        const identity = useRequestIdentity(event);

        if (
            identity &&
            identity.type === 'client' &&
            isSelfToken(id)
        ) {
            id = identity.id;
        }

        const actor = buildActorContext(event);
        const { entity, secret } = await this.service.rotateSecret(
            id,
            data,
            actor,
            getRequestRealmID(event),
        );

        return { data: entity, meta: { secret } };
    }

    @DDelete('/:id', [ForceLoggedInMiddleware])
    @DStatus(202)
    async drop(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Client>> {
        const actor = buildActorContext(event);
        const entity = await this.service.delete(id, actor);

        return { data: entity, meta: {} };
    }
}
