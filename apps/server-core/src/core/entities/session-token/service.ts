/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    BuiltInPolicyType,
    PermissionError,
    appendQueryConditions,
    evaluateRecord,
    isPermissionError,
    scopeQuery,
} from '@authup/access';
import { AuthupError, EntityNotFoundError, ErrorCode } from '@authup/errors';
import { isObject } from '@authup/kit';
import { createURLCodec } from '@rapiq/codec-url';
import type { ICondition } from '@rapiq/core';
import {
    FilterCompoundOperator,
    FilterFieldOperator,
    and,
    eq,
    isFilter,
    isFilters,
} from '@rapiq/core';
import { PermissionName } from '@authup/core-kit';
import type { Session, SessionToken } from '@authup/core-kit';
import { AbstractEntityService } from '@authup/server-kit';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import type { IOAuth2TokenRepository, ISessionTokenRepository  } from '../../oauth2/index.ts';
import {
    attributeNamesOf,
    decodeQuery,
    readRequestAttributeNames,
    redactUnreachedRelations,
    widenSparseRootProjection,
} from '../../query/index.ts';
import { sessionTokenSchema } from './schema.ts';
import type { ISessionTokenService, SessionTokenDeleteManyResult } from './types.ts';

/**
 * Filter keys that make a bulk revoke a TARGETED one. A query carrying none of
 * them is rejected rather than treated as "everything": unlike the session
 * bulk revoke, there is no meaningful self-service fallback here, so an
 * unrecognized filter must fail loudly instead of silently widening.
 */
export const SESSION_TOKEN_FILTER_KEYS = [
    'id',
    'sessionId',
    'clientId',
] as const;

export type SessionTokenServiceContext = {
    repository: ISessionTokenRepository,
    tokenRepository?: IOAuth2TokenRepository,
};

export class SessionTokenService extends AbstractEntityService implements ISessionTokenService {
    protected repository: ISessionTokenRepository;

    protected tokenRepository?: IOAuth2TokenRepository;

    constructor(ctx: SessionTokenServiceContext) {
        super();
        this.repository = ctx.repository;
        this.tokenRepository = ctx.tokenRepository;
    }

    /**
     * A token row carries no subject of its own, so ownership resolves through
     * the joined session. A row whose session did not load fails closed.
     */
    protected isOwnedBy(entity: SessionToken, actor: ActorContext): boolean {
        const session = entity.session as Session | undefined;

        return this.mayActOnOwnAccount(actor) &&
            !!actor.identity &&
            !!session &&
            session.sub === actor.identity.data.id &&
            session.subKind === actor.identity.type;
    }

    /**
     * Throws a permission error unless `name` passes for the row. The row
     * carries no realm of its own, so its session's realm is the record realm;
     * a row whose session did not load is denied outright.
     */
    protected async evaluateToken(
        actor: ActorContext,
        name: `${PermissionName}`,
        entity: SessionToken,
        attributeNames?: string[],
    ): Promise<void> {
        const session = entity.session as Session | undefined;

        if (!session) {
            throw new PermissionError();
        }

        await evaluateRecord(actor.permissionEvaluator, {
            name,
            realm: session.realmId,
            data: {
                [BuiltInPolicyType.ATTRIBUTES]: entity,
                ...(attributeNames ? { [BuiltInPolicyType.ATTRIBUTE_NAMES]: attributeNames } : {}),
            },
        });
    }

    /** {@link evaluateToken} as a predicate: only a permission error reads as `false`. */
    protected async reachesToken(
        actor: ActorContext,
        name: `${PermissionName}`,
        entity: SessionToken,
        attributeNames?: string[],
    ): Promise<boolean> {
        try {
            await this.evaluateToken(actor, name, entity, attributeNames);

            return true;
        } catch (e) {
            if (isPermissionError(e)) {
                return false;
            }

            throw e;
        }
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<SessionToken>> {
        const parsed = await decodeQuery(query, { schema: sessionTokenSchema, actor });

        // The row carries no realm or subject of its own, so the reach and
        // the ownership alternative are both conditions on the joined
        // session. A grant whose policy does not lower falls back to the
        // per-row loop below.
        const scope = await scopeQuery(parsed, actor.permissionEvaluator, {
            names: [PermissionName.SESSION_READ],
            ownership: actor.identity && this.mayActOnOwnAccount(actor) ?
                and(
                    eq('session.sub', actor.identity.data.id),
                    eq('session.subKind', actor.identity.type),
                ) :
                null,
            selfService: true,
            realmAttributeName: 'session.realmId',
            widen: (input) => widenSparseRootProjection(input, sessionTokenSchema),
            attributeNames: attributeNamesOf(sessionTokenSchema),
        });

        if (!scope.post) {
            const result = await this.repository.findMany(scope.query);

            return {
                ...result,
                data: await redactUnreachedRelations(result.data, scope.query, sessionTokenSchema, actor),
            };
        }

        // the rows are evaluated one by one, each on its whole default row
        const widened = scope.query;
        const { data: entities, meta } = await this.repository.findMany(widened);

        const data: SessionToken[] = [];

        for (const entity of entities) {
            if (this.isOwnedBy(entity, actor)) {
                data.push(entity);

                continue;
            }

            const reached = await this.reachesToken(
                actor,
                PermissionName.SESSION_READ,
                entity,
                readRequestAttributeNames(entity, widened, sessionTokenSchema),
            );

            if (!reached) {
                continue;
            }

            data.push(entity);
        }

        return {
            data: await redactUnreachedRelations(data, widened, sessionTokenSchema, actor),
            meta,
        };
    }

    async getOne(id: string, actor: ActorContext): Promise<SessionToken> {
        const entity = await this.loadOneForActor(id, actor, PermissionName.SESSION_READ);

        return entity;
    }

    async delete(id: string, actor: ActorContext): Promise<SessionToken> {
        const entity = await this.loadOneForActor(id, actor, PermissionName.SESSION_DELETE);

        await this.revoke(entity);

        return entity;
    }

    async deleteMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<SessionTokenDeleteManyResult> {
        if (!actor.identity) {
            throw new AuthupError({ code: ErrorCode.IDENTITY_UNAUTHORIZED, message: 'Authentication required.' });
        }

        if (!this.hasTargetFilter(query)) {
            throw new AuthupError({
                code: ErrorCode.BAD_REQUEST,
                message: 'A bulk revoke must be scoped by id, sessionId or clientId.',
            });
        }

        // strict: a leaf the schema would drop (the target one included,
        // which the schemaless check above cannot see) must refuse the
        // revoke rather than widen it
        const parsed = await decodeQuery(query, {
            schema: sessionTokenSchema,
            parameters: ['filters'],
            actor,
            throwOnFailure: true,
        });

        let canDeleteAll = true;

        try {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.SESSION_DELETE });
        } catch (e) {
            if (!this.mayActOnOwnAccount(actor)) {
                throw e;
            }

            canDeleteAll = false;
        }

        const scoped = canDeleteAll ? parsed : appendQueryConditions(
            parsed,
            and(
                eq('session.sub', actor.identity.data.id),
                eq('session.subKind', actor.identity.type),
            ),
        );

        const entities = await this.repository.findAllByQuery(scoped);

        let count = 0;

        for (const entity of entities) {
            if (
                !this.isOwnedBy(entity, actor) &&
                !await this.reachesToken(actor, PermissionName.SESSION_DELETE, entity)
            ) {
                continue;
            }

            await this.revoke(entity);
            count += 1;
        }

        return { count };
    }

    // -----------------------------------------------------

    protected async loadOneForActor(
        id: string,
        actor: ActorContext,
        permission: `${PermissionName}`,
    ): Promise<SessionToken> {
        const entity = await this.repository.findOneWithSessionById(id);

        if (!entity) {
            throw new EntityNotFoundError();
        }

        if (!this.isOwnedBy(entity, actor)) {
            await actor.permissionEvaluator.preEvaluate({ name: permission });
            await this.evaluateToken(actor, permission, entity);
        }

        return entity;
    }

    /**
     * Revoke, not delete. The row is stamped and the jti is blocklisted with a
     * TTL pinned to the token's real expiry, so an in-flight access token stops
     * introspecting as active instead of surviving to its own `exp`.
     */
    protected async revoke(entity: SessionToken): Promise<void> {
        const at = new Date().toISOString();

        await this.repository.revokeById(entity.id, at);

        // Stamp the in-memory row too: `delete()` returns this object as the
        // response body, and without it a just-revoked token reports
        // `revokedAt: null` until the client reads it again.
        entity.revokedAt = at;

        if (this.tokenRepository) {
            await this.tokenRepository.setInactive(
                entity.id,
                Math.floor(new Date(entity.expiresAt).getTime() / 1000),
            );
        }
    }

    protected hasTargetFilter(query?: Record<string, any>): boolean {
        if (!isObject(query)) {
            return false;
        }

        let parsed;

        try {
            parsed = SessionTokenService.queryCodec.decode(query);
        } catch {
            return false;
        }

        if (!parsed) {
            return false;
        }

        return this.hasTargetCondition(parsed.filters);
    }

    /**
     * Whether the condition BOUNDS the query to a target scope.
     *
     * The question is not "does a target key appear somewhere" but "is the
     * result set constrained by one". Those differ, and the difference is a
     * mass revoke:
     *
     * - `and` is bounded when ANY conjunct is: the others can only narrow it.
     * - `or` is bounded only when EVERY branch is. `or(eq(id,x), eq(kind,access))`
     *   names a target key and still selects every access token.
     * - `not` is never a scope. A negation of a scoped predicate is its
     *   complement, which is nearly everything.
     *
     * The expression dialect is what makes the last two reachable: rapiq
     * collapses `not(eq(...))` into an `ne` leaf, but `not(and(...))` stays a
     * compound node, and `or(...)` has no bracket-dialect spelling at all.
     */
    protected hasTargetCondition(condition: ICondition): boolean {
        if (isFilters(condition)) {
            if (condition.operator === FilterCompoundOperator.NOT) {
                return false;
            }

            if (condition.operator === FilterCompoundOperator.OR) {
                return condition.value.length > 0 &&
                    condition.value.every((child) => this.hasTargetCondition(child));
            }

            return condition.value.some((child) => this.hasTargetCondition(child));
        }

        if (isFilter(condition)) {
            if (!(SESSION_TOKEN_FILTER_KEYS as readonly string[]).includes(condition.field)) {
                return false;
            }

            // The OPERATOR decides, not just the field. A negation or a range
            // names a target key while selecting nearly every row.
            //
            // Note this guard is inverted relative to the session bulk revoke,
            // which was the model for it: there, failing the check falls back
            // to the SELF-service path, so a permissive check is the safe
            // direction. Here, passing it IS the destructive path.
            if (condition.operator === FilterFieldOperator.EQUAL) {
                return condition.value !== '' &&
                    condition.value !== null &&
                    typeof condition.value !== 'undefined';
            }

            if (condition.operator === FilterFieldOperator.IN) {
                // An empty membership set is not a scope: it decodes to a
                // predicate nothing satisfies, but it would still authorize the
                // admin path alongside whatever else the query carries.
                return Array.isArray(condition.value) && condition.value.length > 0;
            }

            return false;
        }

        return false;
    }

    /**
     * Schemaless decode — dialect detection only. The allow-list is enforced
     * downstream by the schema-bound decode.
     */
    protected static queryCodec = createURLCodec();
}
