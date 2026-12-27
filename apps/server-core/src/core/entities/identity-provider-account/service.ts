/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    BuiltInPolicyType,
    appendQueryConditions,
    compileQueryReach,
    evaluateRecord,
    gateQueryFields,
    reachesRecord,
} from '@authup/access';
import { EntityNotFoundError } from '@authup/errors';
import type { IdentityProviderAccount } from '@authup/core-kit';
import {
    EntityType,
    EventName,
    EventRefType,
    EventScope,
    IdentityType,
    PermissionName,
} from '@authup/core-kit';
import { AbstractEntityService } from '@authup/server-kit';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import { eq, inArray, or } from '@rapiq/core';
import type { IQuery } from '@rapiq/core';
import {
    decodeQuery,
    readRequestAttributeNames,
    trimReachCheckFields,
    widenSparseRootProjection,
} from '../../query/index.ts';
import type { IUserIdentityRepository } from '../../identity/entities/user/types.ts';
import type { EventRequestContext, IEventService } from '../event/index.ts';
import { IdentityProviderAccountUnlinkBlockedError } from './error.ts';
import { identityProviderAccountSchema } from './schema.ts';
import type {
    IIdentityProviderAccountRepository,
    IIdentityProviderAccountService,
    IdentityProviderAccountServiceReadOptions,
} from './types.ts';

export type IdentityProviderAccountServiceContext = {
    repository: IIdentityProviderAccountRepository,
    userRepository: IUserIdentityRepository,
    eventService?: IEventService,
    requestContext?: () => EventRequestContext | undefined,
};

export class IdentityProviderAccountService extends AbstractEntityService implements IIdentityProviderAccountService {
    protected repository: IIdentityProviderAccountRepository;

    protected userRepository: IUserIdentityRepository;

    protected eventService?: IEventService;

    protected requestContext?: () => EventRequestContext | undefined;

    constructor(ctx: IdentityProviderAccountServiceContext) {
        super();
        this.repository = ctx.repository;
        this.userRepository = ctx.userRepository;
        this.eventService = ctx.eventService;
        this.requestContext = ctx.requestContext;
    }

    protected isOwnedBy(entity: IdentityProviderAccount, actor: ActorContext): boolean {
        return this.mayActOnOwnAccount(actor) &&
            !!actor.identity &&
            actor.identity.type === IdentityType.USER &&
            entity.userId === actor.identity.data.id;
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
        options: IdentityProviderAccountServiceReadOptions = {},
    ): Promise<EntityRepositoryFindManyResult<IdentityProviderAccount>> {
        const parsed = await decodeQuery(query, { schema: identityProviderAccountSchema, actor });

        let canReadAll = true;

        try {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.IDENTITY_PROVIDER_ACCOUNT_READ });
        } catch (e) {
            // Rows are always user-owned, so only a user identity has a
            // self-service scope to fall back to.
            if (
                !this.mayActOnOwnAccount(actor) ||
                !actor.identity ||
                actor.identity.type !== IdentityType.USER
            ) {
                throw e;
            }

            canReadAll = false;
        }

        const repositoryOptions = options.realmId ? { realmId: options.realmId } : {};

        if (!canReadAll) {
            return this.repository.findMany(parsed, {
                ...repositoryOptions,
                userId: actor.identity!.data.id,
            });
        }

        const self = actor.identity && actor.identity.type === IdentityType.USER && this.mayActOnOwnAccount(actor) ?
            eq('userId', actor.identity.data.id) :
            null;

        // The realm reach of the grant, compiled into a row condition and
        // lowered onto `userRealmId` — this entity carries no `realmId`
        // (issue #3601). Own rows stay readable whatever the reach says, the
        // same short-circuit `isOwnedBy` applies per row below, so the
        // ownership term is OR-ed onto it.
        const reach = {
            name: PermissionName.IDENTITY_PROVIDER_ACCOUNT_READ,
            realmAttributeName: 'userRealmId',
        };

        let gated: IQuery | undefined;
        let compiled = await compileQueryReach(parsed, actor.permissionEvaluator, reach);

        // an attribute names policy never lowers: settle it field by field
        if (compiled.verdict === 'post') {
            gated = await gateQueryFields(parsed, actor.permissionEvaluator, reach, {
                schema: identityProviderAccountSchema,
                ownership: self,
            });

            if (gated) {
                compiled = await compileQueryReach(gated, actor.permissionEvaluator, reach, { fieldsGated: true });
            }
        }

        if (compiled.verdict !== 'post') {
            let scoped = gated ?? parsed;

            if (compiled.verdict === 'deny') {
                scoped = appendQueryConditions(scoped, self ?? inArray('id', []));
            } else if (compiled.verdict === 'conditional') {
                scoped = appendQueryConditions(
                    scoped,
                    self ? or(self, compiled.condition) : compiled.condition,
                );
            }

            return this.repository.findMany(scoped, repositoryOptions);
        }

        // the rows are evaluated one by one, each on its whole default row
        const widened = widenSparseRootProjection(parsed, identityProviderAccountSchema, ['userRealmId', 'userId']);
        const { data: entities, meta } = await this.repository.findMany(widened, repositoryOptions);

        const data: IdentityProviderAccount[] = [];

        for (const entity of entities) {
            if (this.isOwnedBy(entity, actor)) {
                data.push(entity);

                continue;
            }

            const reached = await reachesRecord(actor.permissionEvaluator, {
                name: PermissionName.IDENTITY_PROVIDER_ACCOUNT_READ,
                realm: entity.userRealmId,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: entity,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRequestAttributeNames(entity, widened),
                },
            });

            if (!reached) {
                continue;
            }

            data.push(entity);
        }

        trimReachCheckFields(data, widened);

        return { data, meta };
    }

    async getOne(
        id: string,
        actor: ActorContext,
        options: IdentityProviderAccountServiceReadOptions = {},
    ): Promise<IdentityProviderAccount> {
        const entity = await this.repository.findOneById(id);

        if (!entity || (options.realmId && entity.userRealmId !== options.realmId)) {
            // A realm mismatch on the nested mount fails as not-found (no
            // cross-realm existence oracle).
            throw new EntityNotFoundError();
        }

        if (!this.isOwnedBy(entity, actor)) {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.IDENTITY_PROVIDER_ACCOUNT_READ });
            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.IDENTITY_PROVIDER_ACCOUNT_READ,
                realm: entity.userRealmId,
                data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
            });
        }

        return entity;
    }

    async delete(
        id: string,
        actor: ActorContext,
        options: IdentityProviderAccountServiceReadOptions = {},
    ): Promise<IdentityProviderAccount> {
        const entity = await this.repository.findOneById(id);

        if (!entity || (options.realmId && entity.userRealmId !== options.realmId)) {
            throw new EntityNotFoundError();
        }

        if (!this.isOwnedBy(entity, actor)) {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.IDENTITY_PROVIDER_ACCOUNT_DELETE });
            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.IDENTITY_PROVIDER_ACCOUNT_DELETE,
                realm: entity.userRealmId,
                data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
            });
        }

        // Lockout guard, enforced for EVERY caller (admin included): the
        // last linked account of a user with no alternative login (no
        // password) is their only way in. An admin sets a password first.
        // The count and the delete run atomically in the repository (one
        // transaction, the user's rows locked), so two concurrent unlinks
        // cannot both pass the guard and strand the account. `password` is
        // immutable on this path, so reading it here (outside the
        // transaction) is safe: a concurrent password set can only make the
        // guard more permissive, never less.
        const user = await this.userRepository.findOneById(entity.userId);
        const userHasOtherLogin = !user || !!user.password;

        const { id: entityId } = entity;
        const removed = await this.repository.removeGuarded(entity, userHasOtherLogin);

        if (!removed) {
            throw new IdentityProviderAccountUnlinkBlockedError();
        }

        entity.id = entityId;

        const requestContext = this.requestContext ?
            this.requestContext() :
            undefined;

        await this.eventService?.record({
            scope: EventScope.IDENTITY,
            name: EventName.IDENTITY_PROVIDER_UNLINKED,
            refType: EventRefType.IDENTITY_PROVIDER_ACCOUNT,
            refId: entityId,
            references: [
                { refType: EntityType.USER, refId: entity.userId },
                { refType: EntityType.IDENTITY_PROVIDER, refId: entity.providerId },
            ],
            realmId: entity.userRealmId ?? null,
            actorType: actor.identity?.type ?? null,
            actorId: actor.identity?.data.id ?? null,
            actorName: actor.identity?.data.name ?? null,
            sessionId: requestContext?.sessionId ?? null,
            requestPath: requestContext?.requestPath ?? null,
            requestMethod: requestContext?.requestMethod ?? null,
            requestIpAddress: requestContext?.requestIpAddress ?? null,
            requestUserAgent: requestContext?.requestUserAgent ?? null,
            data: { providerId: entity.providerId },
        });

        return entity;
    }
}
