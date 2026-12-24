/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    DContext,
    DController,
    DDelete,
    DGet,
    DPath,
    DStatus,
    DTags,
} from '@routup/decorators';
import type { Session } from '@authup/core-kit';
import type { Logger } from '@authup/server-kit';
import type { IAppEvent } from 'routup';
import { useRequestQuery } from '@routup/basic/query';
import type {
    EntityCollectionResponse,
    EntityRecordResponse,
    EntityStatsResponse,
    SessionDeleteManyResponse,
} from '@authup/core-http-kit';
import { isSelfToken } from '../../../../../utils/index.ts';
import type {
    IEntityStatsService,
    IIdentityPermissionProvider,
    IIdentityResolver,
    ISessionRepository,
    ISessionService,
} from '../../../../../core/index.ts';
import {
    RECORD_QUERY_PARAMETERS,
    STATS_QUERY_PARAMETERS,
    deriveAmrAcr,
    describeQuerySchema,
    resolveIntrospectionSubject,
    sessionSchema,
} from '../../../../../core/index.ts';
import { DQuerySchema } from '../../../decorators/index.ts';
import { ForceLoggedInMiddleware } from '../../../middleware/index.ts';
import {
    buildActorContext,
    useRequestIdentity,
    useRequestScopes,
    useRequestSessionId,
    useRequestTokenPayload,
} from '../../../request/index.ts';
import { EntityType, IdentityType } from '@authup/core-kit';
import type { OAuth2TokenIntrospectionResponse } from '@authup/specs';
import { OAuth2SubKind, serializeOAuth2Scope } from '@authup/specs';
import { useRequestCookie } from '@routup/basic/cookie';
import { SYSTEM_CLIENT_SCOPE_NAMES } from '../../../../../core/entities/client/system-clients.ts';
import { buildSessionCookieName, unsetSessionCookie } from '../../../cookie/index.ts';
import { serveEntityStats } from '../stats.ts';

export type SessionControllerContext = {
    statsService: IEntityStatsService,
    /**
     * Only the cookie-session additions below use these (plan 088). The entity
     * routes delegate wholly to `service`, as every entity controller does.
     */
    baseURL?: string,
    identityResolver?: IIdentityResolver,
    identityPermissionProvider?: IIdentityPermissionProvider,
    sessionRepository?: ISessionRepository,
    logger?: Logger,
    service: ISessionService,
};

@DTags('session')
@DController(['/sessions', '/realms/:realmId/sessions'])
export class SessionController {
    protected service: ISessionService;

    protected baseURL?: string;

    protected identityResolver?: IIdentityResolver;

    protected identityPermissionProvider?: IIdentityPermissionProvider;

    protected sessionRepository?: ISessionRepository;

    protected logger?: Logger;

    protected statsService: IEntityStatsService;

    constructor(ctx: SessionControllerContext) {
        this.statsService = ctx.statsService;
        this.service = ctx.service;
        this.baseURL = ctx.baseURL;
        this.identityResolver = ctx.identityResolver;
        this.identityPermissionProvider = ctx.identityPermissionProvider;
        this.sessionRepository = ctx.sessionRepository;
        this.logger = ctx.logger;
    }

    /**
     * The caller's own session as a CONTEXT rather than a row: the identity
     * claims and permission projection a console hydrates its store from, which
     * is what `POST /token/introspect` answers minus everything token-shaped.
     *
     * A sibling of `@me` rather than a replacement for it: `GET /sessions/@me`
     * returns the `auth_sessions` ROW, and a console needs the subject's claims
     * and permissions, which are not on it. Named `introspect` because it is
     * literally the introspection projection, keyed off the request's own
     * credential instead of a token in the body.
     *
     * The permissions are the grants the request's own token carries (#3597),
     * what its request evaluation reads: narrowed to the bearer's client, not
     * narrowed for the console cookie. A bearer without the `global` scope
     * reports none, as its requests evaluate none (#3749).
     */
    @DGet('/@me/introspect', [ForceLoggedInMiddleware])
    async getOwnIntrospection(
        @DContext() event: IAppEvent,
    ): Promise<OAuth2TokenIntrospectionResponse> {
        // A per-user document whose only discriminator may be an opaque
        // cookie, which is exactly what an intermediary can cross-serve.
        // `vary` is APPENDED because @routup/cors already put `origin` there.
        event.response.headers.set('cache-control', 'no-store');
        event.response.headers.append('vary', 'cookie');

        const identity = useRequestIdentity(event);
        const sessionId = useRequestSessionId(event);

        if (
            !identity ||
            !sessionId ||
            identity.type !== IdentityType.USER ||
            !this.identityResolver ||
            !this.identityPermissionProvider
        ) {
            return { active: false };
        }

        // The session the credential itself names, read to describe that
        // credential (like `POST /token/introspect` of the own token), so a
        // bearer without `global` is answered too: its claims are narrowed
        // by its scopes and it reports no grant.
        const actor = { ...buildActorContext(event), scopeRestricted: false };
        const session = await this.service.getOne(sessionId, actor);

        if (!session) {
            return { active: false };
        }

        const subject = await resolveIntrospectionSubject({
            identityResolver: this.identityResolver,
            identityPermissionProvider: this.identityPermissionProvider,
            logger: this.logger,
        }, {
            token: {
                sub: identity.id,
                sub_kind: identity.type,
                realm_id: identity.realmId,
                client_id: useRequestTokenPayload(event)?.client_id,
            },
            active: true,
            scopes: useRequestScopes(event),
        });

        if (!subject) {
            return { active: false };
        }

        return {
            active: true,
            // the identity's grant list, paired with the catalog GET /authorization serves
            permissions: subject.permissions,
            sub: identity.id,
            sub_kind: OAuth2SubKind.USER,
            session_id: session.id,
            realm_id: identity.realmId,
            realm_name: identity.realmName,
            scope: serializeOAuth2Scope(SYSTEM_CLIENT_SCOPE_NAMES),
            ...deriveAmrAcr(session),
            ...subject.claims,
        };
    }

    /**
     * Declared before the record read on purpose: `/:id` would otherwise
     * take the `@stats` segment as an id.
     */
    @DQuerySchema(EntityType.SESSION, 'stats')
    @DGet('/@stats', [ForceLoggedInMiddleware])
    async getStats(
        @DContext() event: IAppEvent,
    ): Promise<EntityStatsResponse> {
        return serveEntityStats(
            event,
            this.statsService,
            describeQuerySchema(sessionSchema, STATS_QUERY_PARAMETERS),
        );
    }

    @DQuerySchema(EntityType.SESSION, 'collection')
    @DGet('', [ForceLoggedInMiddleware])
    async getMany(
        @DContext() event: IAppEvent,
    ): Promise<EntityCollectionResponse<Session>> {
        const actor = buildActorContext(event);
        const {
            data,
            meta,
        } = await this.service.getMany(useRequestQuery(event), actor);

        return {
            data,
            meta: {
                ...meta,
                schema: describeQuerySchema(sessionSchema),
            },
        };
    }

    @DQuerySchema(EntityType.SESSION, 'record')
    @DGet('/:id', [ForceLoggedInMiddleware])
    async getOne(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Session>> {
        const actor = buildActorContext(event);

        // `@me` / `@self` resolve to the caller's current session.
        const resolvedId = isSelfToken(id) ? (useRequestSessionId(event) ?? id) : id;

        const entity = await this.service.getOne(resolvedId, actor);

        return { data: entity, meta: { schema: describeQuerySchema(sessionSchema, RECORD_QUERY_PARAMETERS) } };
    }

    /**
     * Revoke sessions. The filter decides WHICH of two things this does, so
     * read the key list before sending one.
     *
     * Naming a target (`id`, `sub`, `subKind`, `userId`, `clientId` or
     * `realmId`) is the administrative force-logout, gated by
     * `SESSION_DELETE` and a per-session realm match. Naming NONE of them is
     * the self-service "log out my other devices": it revokes the caller's
     * own sessions except the current one, narrowed by any other filter it
     * carries (`?filter[seenAt]=<...` logs out only the devices unseen since
     * then).
     *
     * Both paths decode strictly: a condition the schema cannot apply (an
     * unknown key, a malformed or empty value, a relation the caller may not
     * read) answers 400 rather than widening the revoke. Only the flat keys
     * above select the admin path; `filter[user.id]` stays self-service.
     */
    @DDelete('', [ForceLoggedInMiddleware])
    @DQuerySchema(EntityType.SESSION, 'filters')
    @DStatus(202)
    async dropMany(
        @DContext() event: IAppEvent,
    ): Promise<SessionDeleteManyResponse> {
        const actor = buildActorContext(event);

        // A recognized target filter (e.g. `?filter[userId]=<uuid>`) → admin
        // force-logout (SESSION_DELETE + per-session realm-match). Otherwise →
        // self-service over the caller's own sessions (keeps the current one).
        const result = await this.service.deleteMany(actor, {
            query: useRequestQuery(event),
            currentSessionId: useRequestSessionId(event),
        });

        return result;
    }

    @DDelete('/:id', [ForceLoggedInMiddleware])
    @DStatus(202)
    async drop(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ): Promise<EntityRecordResponse<Session>> {
        const actor = buildActorContext(event);

        const resolvedId = isSelfToken(id) ? (useRequestSessionId(event) ?? id) : id;
        const entity = await this.service.delete(resolvedId, actor);

        // Sign-out for a cookie session, folded in here rather than given its
        // own route (plan 088). Revoking the row was always most of the job;
        // the reason this endpoint could not BE the sign-out was that it left
        // a dead cookie the browser kept presenting on every request. Clearing
        // it removes that, and the same-origin gate is already upstream: a
        // cookie only authenticates at all when the middleware accepted it.
        // Only for the caller's OWN session: revoking another device must not
        // drop the credential of the one doing the revoking.
        if (
            this.baseURL &&
            resolvedId === useRequestSessionId(event) &&
            useRequestCookie(event, buildSessionCookieName(this.baseURL))
        ) {
            unsetSessionCookie(event, this.baseURL);
        }

        return { data: entity, meta: {} };
    }
}
