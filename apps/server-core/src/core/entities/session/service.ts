/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ScopedQuery } from '@authup/access';
import {
    BuiltInPolicyType,
    PermissionError,
    appendQueryConditions,
    evaluateRecord,
    isPermissionAttributesError,
    omitRecordAttributes,
    reachesRecord,
    scopeQuery,
} from '@authup/access';
import { AuthupError, EntityNotFoundError, ErrorCode } from '@authup/errors';
import { isObject } from '@authup/kit';
import { createURLCodec } from '@rapiq/codec-url';
import type { ICondition, IQuery } from '@rapiq/core';
import {
    and,
    eq,
    isFilter,
    isFilters,
} from '@rapiq/core';
import { PermissionName } from '@authup/core-kit';
import type { Session } from '@authup/core-kit';
import { AbstractEntityService } from '@authup/server-kit';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import type { ISessionManager, ISessionRepository } from '../../authentication/index.ts';
import { SESSION_FILTER_KEYS } from '../../authentication/index.ts';
import type { ISessionService, SessionDeleteManyOptions, SessionDeleteManyResult } from './types.ts';
import {
    decodeQuery,
    readRecordAttributeNames,
    readRequestAttributeNames,
    redactUnreachedRelations,
    schemaRegistry,
    widenToSchema,
} from '../../query/index.ts';
import { sessionSchema } from './schema.ts';

export type SessionServiceContext = {
    repository: ISessionRepository,
    /**
     * Every revoke goes through the manager rather than the repository: its
     * `revoke` is the one chokepoint that pushes the back-channel logout.
     */
    sessionManager: ISessionManager,
};

export class SessionService extends AbstractEntityService implements ISessionService {
    protected repository: ISessionRepository;

    protected sessionManager: ISessionManager;

    constructor(ctx: SessionServiceContext) {
        super();
        this.repository = ctx.repository;
        this.sessionManager = ctx.sessionManager;
    }

    protected isOwnedBy(session: Session, actor: ActorContext): boolean {
        return this.mayActOnOwnAccount(actor) &&
            !!actor.identity &&
            session.sub === actor.identity.data.id &&
            session.subKind === actor.identity.type;
    }

    async scopeRead(query: IQuery, actor: ActorContext): Promise<ScopedQuery> {
        return scopeQuery(query, actor.permissionEvaluator, {
            names: [PermissionName.SESSION_READ],
            ownership: actor.identity && this.mayActOnOwnAccount(actor) ?
                and(eq('sub', actor.identity.data.id), eq('subKind', actor.identity.type)) :
                null,
            selfService: true,
            widen: widenToSchema(sessionSchema),
            schema: sessionSchema,
            // an included user holds a map
            registry: schemaRegistry,
            retain: ['sub', 'subKind'],
        });
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<Session>> {
        const parsed = await decodeQuery(query, { schema: sessionSchema, actor });

        // the list's gate, shared with the session statistic (scopeRead): own
        // sessions are always readable, so ownership composes as an
        // OR-alternative, and stands alone for an actor without SESSION_READ.
        // A non-expressible policy falls back to the per-row loop below.
        const scope = await this.scopeRead(parsed, actor);

        if (!scope.post) {
            const result = await this.repository.findMany(scope.query);

            return { ...result, data: await redactUnreachedRelations(result.data, scope.query, sessionSchema, actor) };
        }

        const { data: entities, meta } = await this.repository.findMany(scope.query);

        const data: Session[] = [];

        for (const entity of entities) {
            if (this.isOwnedBy(entity, actor)) {
                data.push(entity);

                continue;
            }

            const reached = await reachesRecord(actor.permissionEvaluator, {
                name: PermissionName.SESSION_READ,
                realm: entity.realmId,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: entity,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRequestAttributeNames(entity, sessionSchema, scope.query),
                },
            });

            if (!reached) {
                continue;
            }

            data.push(entity);
        }

        return {
            data: await redactUnreachedRelations(data, scope.query, sessionSchema, actor),
            meta,
        };
    }

    async getOne(id: string, actor: ActorContext): Promise<Session> {
        let entity = await this.repository.findOneById(id);

        if (!entity) {
            throw new EntityNotFoundError();
        }

        if (!this.isOwnedBy(entity, actor)) {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.SESSION_READ });

            try {
                await evaluateRecord(actor.permissionEvaluator, {
                    name: PermissionName.SESSION_READ,
                    realm: entity.realmId,
                    data: {
                        [BuiltInPolicyType.ATTRIBUTES]: entity,
                        [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRecordAttributeNames(entity, sessionSchema),
                    },
                });
            } catch (e) {
                if (!isPermissionAttributesError(e)) {
                    throw e;
                }

                entity = omitRecordAttributes(entity, e.names);
            }
        }

        return entity;
    }

    async delete(id: string, actor: ActorContext): Promise<Session> {
        const entity = await this.repository.findOneById(id);

        if (!entity) {
            throw new EntityNotFoundError();
        }

        if (!this.isOwnedBy(entity, actor)) {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.SESSION_DELETE });
            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.SESSION_DELETE,
                realm: entity.realmId,
                data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
            });
        }

        await this.sessionManager.revoke(entity.id);

        return entity;
    }

    async deleteMany(
        actor: ActorContext,
        options: SessionDeleteManyOptions = {},
    ): Promise<SessionDeleteManyResult> {
        if (!actor.identity) {
            throw new AuthupError({ code: ErrorCode.IDENTITY_UNAUTHORIZED, message: 'Authentication required.' });
        }

        if (this.hasTargetFilter(options.query)) {
            return this.deleteManyByQuery(actor, options.query!);
        }

        if (!this.mayActOnOwnAccount(actor)) {
            throw new PermissionError();
        }

        return this.deleteManyForSelf(actor, options.currentSessionId, options.query);
    }

    /**
     * True when the query carries at least one recognized target filter — the
     * discriminator between the admin bulk-revoke path and self-service. An
     * unrecognized / empty filter falls through to self-service (fail-safe: a
     * typo can never trigger an unconstrained mass delete).
     *
     * The wire may carry either dialect (v2 expression or legacy bracket
     * filters), so the decision decodes to the rapiq IR and inspects the
     * condition tree instead of poking at the raw payload.
     */
    protected hasTargetFilter(query?: Record<string, any>): boolean {
        if (!isObject(query)) {
            return false;
        }

        let parsed;

        try {
            parsed = SessionService.queryCodec.decode(query);
        } catch {
            // unreadable filter — fail-safe to self-service
            return false;
        }

        if (!parsed) {
            return false;
        }

        return this.hasTargetCondition(parsed.filters);
    }

    protected hasTargetCondition(condition: ICondition): boolean {
        if (isFilters(condition)) {
            return condition.value.some((child) => this.hasTargetCondition(child));
        }

        if (isFilter(condition)) {
            return (SESSION_FILTER_KEYS as readonly string[]).includes(condition.field) &&
                condition.value !== '';
        }

        return false;
    }

    /**
     * Schemaless decode — dialect detection only. The allow-list is
     * enforced downstream by the repository's schema-bound decode.
     */
    protected static queryCodec = createURLCodec();

    /**
     * Revoke the actor's own sessions except the current one, narrowed by
     * whatever filter the request carries (#3642). The filter is decoded
     * strictly and the owner scope is appended rather than trusted from it,
     * so "log out my devices unseen since X" revokes exactly those, and a
     * filter the schema would drop answers 400 instead of widening the
     * revoke to every other session.
     */
    protected async deleteManyForSelf(
        actor: ActorContext,
        currentSessionId?: string,
        query?: Record<string, any>,
    ): Promise<SessionDeleteManyResult> {
        const owner = {
            sub: actor.identity!.data.id,
            subKind: actor.identity!.type,
        };

        let sessions: Session[];

        if (this.hasFilter(query)) {
            const parsed = await decodeQuery(query, {
                schema: sessionSchema,
                parameters: ['filters'],
                actor,
                throwOnFailure: true,
            });

            sessions = await this.repository.findAllByQuery(appendQueryConditions(
                parsed,
                eq('sub', owner.sub),
                eq('subKind', owner.subKind),
            ));
        } else {
            sessions = await this.repository.findAllByOwner(owner);
        }

        const toRevoke = sessions.filter((session) => !currentSessionId || session.id !== currentSessionId);

        const failed = await this.sessionManager.revokeMany(toRevoke.map((session) => session.id));

        return { count: toRevoke.length - failed.length };
    }

    /**
     * Whether the request carries a filter at all, in either dialect. The
     * schema-bound decode is what judges it; this only decides whether one
     * is needed.
     */
    protected hasFilter(query?: Record<string, any>): boolean {
        if (!isObject(query) || typeof query.filter === 'undefined') {
            return false;
        }

        if (typeof query.filter === 'string') {
            return query.filter.length > 0;
        }

        return !isObject(query.filter) || Object.keys(query.filter).length > 0;
    }

    protected async deleteManyByQuery(
        actor: ActorContext,
        query: Record<string, any>,
    ): Promise<SessionDeleteManyResult> {
        // Gate: an actor without SESSION_DELETE cannot force-logout anyone → 403.
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.SESSION_DELETE });

        const sessions = await this.repository.findAllByQuery(
            await decodeQuery(query, {
                schema: sessionSchema,
                parameters: ['filters'],
                actor,
                throwOnFailure: true,
            }),
        );

        const toRevoke: Session[] = [];

        for (const session of sessions) {
            // Own sessions are always deletable by the actor (mirrors getMany).
            // Otherwise per-session realm-match: a realm_admin only reaches
            // sessions in its realm — cross-realm rows are skipped, not failed,
            // so filter breadth cannot escalate beyond the actor's reach.
            if (!this.isOwnedBy(session, actor)) {
                const reached = await reachesRecord(actor.permissionEvaluator, {
                    name: PermissionName.SESSION_DELETE,
                    realm: session.realmId,
                    data: { [BuiltInPolicyType.ATTRIBUTES]: session },
                });

                if (!reached) {
                    continue;
                }
            }

            toRevoke.push(session);
        }

        const failed = await this.sessionManager.revokeMany(toRevoke.map((session) => session.id));

        return { count: toRevoke.length - failed.length };
    }
}
