/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ScopedQuery } from '@authup/access';
import {
    BuiltInPolicyType,
    evaluateRecord,
    evaluateRecordOneOf,
    isPermissionAttributesError,
    omitRecordAttributes,
    reachesRecordOneOf,
    scopeQuery,
} from '@authup/access';
import { ValidatorGroup, isUUID } from '@authup/kit';
import { EntityNotFoundError, InternalError, ValidationError } from '@authup/errors';
import {
    eq,
} from '@rapiq/core';
import type { IQuery } from '@rapiq/core';
import {
    PermissionName,
    UserValidator,
} from '@authup/core-kit';
import type { User } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import type { IRealmRepository, RealmReadOptions } from '../realm/types.ts';
import { assertPathAssignable } from '../path/helpers.ts';
import type { IPathRepository } from '../path/types.ts';
import type { EventRequestContext } from '../event/types.ts';
import type { ISessionManager, SessionRevocation } from '../../authentication/session/types.ts';
import {
    AbstractEntityService,
    assertRowUnchanged,
    retryOnStaleRow,
} from '@authup/server-kit';
import { UserCredentialsService } from '../../authentication/credential/entities/user/module.ts';
import type { IUserRepository, IUserService } from './types.ts';
import {
    decodeQuery,
    readRecordAttributeNames,
    readRequestAttributeNames,
    trimReachCheckFields,
    widenSparseRootProjection,
    widenToSchema,
} from '../../query/index.ts';
import { userSchema } from './schema.ts';
import { findOneByIdOrNameKey } from '../id-or-name.ts';
import { buildSelfWriteAttributeNames } from '../attribute/index.ts';
import { evaluateUserWrite } from './write.ts';
import { buildRealmLookupOptions } from '../realm/helpers.ts';

export type UserServiceContext = {
    repository: IUserRepository;
    realmRepository: IRealmRepository;
    /**
     * Optional so a caller that never writes a `pathId` needs no folder
     * repository. A supplied `pathId` without it is refused, never accepted
     * unchecked.
     */
    pathRepository?: IPathRepository;
    passwordMinLength?: number;
    /**
     * Ends the user's other sessions when its password changes.
     */
    sessionManager?: ISessionManager;
    requestContext?: () => EventRequestContext | undefined;
};

export class UserService extends AbstractEntityService implements IUserService {
    protected repository: IUserRepository;

    protected realmRepository: IRealmRepository;

    protected pathRepository?: IPathRepository;

    protected validator: UserValidator;

    protected sessionManager?: ISessionManager;

    protected requestContext?: () => EventRequestContext | undefined;

    constructor(ctx: UserServiceContext) {
        super();
        this.repository = ctx.repository;
        this.realmRepository = ctx.realmRepository;
        this.pathRepository = ctx.pathRepository;
        this.validator = new UserValidator({ passwordMinLength: ctx.passwordMinLength });
        this.sessionManager = ctx.sessionManager;
        this.requestContext = ctx.requestContext;
    }

    async scopeRead(query: IQuery, actor: ActorContext): Promise<ScopedQuery> {
        return scopeQuery(query, actor.permissionEvaluator, {
            names: [
                PermissionName.USER_READ,
                PermissionName.USER_UPDATE,
                PermissionName.USER_DELETE,
            ],
            ownership: actor.identity && actor.identity.type === 'user' ?
                eq('id', actor.identity.data.id) :
                null,
            widen: widenToSchema(userSchema),
            schema: userSchema,
            retain: ['id'],
        });
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<User>> {
        const parsed = await decodeQuery(query, { schema: userSchema, actor });

        // the list's gate, shared with the user statistic (scopeRead): the own
        // row is always readable, so the self term composes as an
        // OR-alternative and the whole gate runs as WHERE. A non-expressible
        // policy falls back to the per-row loop below.
        const scope = await this.scopeRead(parsed, actor);

        if (!scope.post) {
            return this.repository.findMany(scope.query);
        }

        const {
            data: entities,
            meta,
        } = await this.repository.findMany(scope.query);

        const data: User[] = [];

        for (const entity of entities) {
            if (
                actor.identity &&
                actor.identity.type === 'user' &&
                actor.identity.data.id === entity.id
            ) {
                data.push(entity);

                continue;
            }

            const reached = await reachesRecordOneOf(actor.permissionEvaluator, {
                name: [
                    PermissionName.USER_READ,
                    PermissionName.USER_UPDATE,
                    PermissionName.USER_DELETE,
                ],
                realm: entity.realmId,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: entity,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRequestAttributeNames(entity, userSchema, scope.query),
                },
            });

            if (!reached) {
                continue;
            }

            data.push(entity);
        }

        trimReachCheckFields(data, scope.query);

        return {
            data,
            meta,
        };
    }

    async getOne(
        idOrName: string,
        actor: ActorContext,
        query?: Record<string, any>,
        options?: RealmReadOptions,
    ): Promise<User> {
        const permissionNames = [
            PermissionName.USER_READ,
            PermissionName.USER_UPDATE,
            PermissionName.USER_DELETE,
        ];

        let isMe = !!actor.identity &&
            actor.identity.type === 'user' &&
            (
                actor.identity.data.id === idOrName ||
                actor.identity.data.name === idOrName
            );

        if (!isMe) {
            await actor.permissionEvaluator.preEvaluateOneOf({ name: permissionNames });
        }

        // the record check below reads the whole default row, also when the
        // key turns out not to name the actor's own row
        const parsed = widenSparseRootProjection(
            await decodeQuery(query, {
                schema: userSchema,
                parameters: ['fields', 'relations'],
                actor,
            }),
            userSchema,
            ['realmId', 'id'],
        );
        let entity = await this.repository.findOne(idOrName, parsed, buildRealmLookupOptions(options));

        if (!entity) {
            throw new EntityNotFoundError();
        }

        if (isMe && actor.identity!.data.id !== entity.id) {
            isMe = false;
            await actor.permissionEvaluator.preEvaluateOneOf({ name: permissionNames });
        }

        if (!isMe) {
            try {
                await evaluateRecordOneOf(actor.permissionEvaluator, {
                    name: permissionNames,
                    realm: entity.realmId,
                    data: {
                        [BuiltInPolicyType.ATTRIBUTES]: entity,
                        [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRecordAttributeNames(entity, userSchema, parsed),
                    },
                });
            } catch (e) {
                if (!isPermissionAttributesError(e)) {
                    throw e;
                }

                entity = omitRecordAttributes(entity, e.names);
            }
        }

        trimReachCheckFields([entity], parsed);

        return entity;
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<User> {
        const { entity } = await this.save(undefined, data, actor);

        return entity;
    }

    async update(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<User> {
        const { entity } = await this.save(idOrName, data, actor, { updateOnly: true });

        return entity;
    }

    async save(
        idOrName: string | undefined,
        data: Record<string, any>,
        actor: ActorContext,
        options: { updateOnly?: boolean } = {},
    ): Promise<{
        entity: User,
        created: boolean
    }> {
        let group: string;

        let entity: User | null | undefined;

        if (idOrName) {
            // A realm key that does not resolve is refused: dropping the
            // predicate would address a row of whichever realm holds the
            // name. Resolved once, before the id and the name lookup.
            const realm = typeof data.realmId === 'string' ?
                await this.realmRepository.resolveOrFail(data.realmId) :
                undefined;

            if (realm) {
                // a realm named by a (possibly uuid-shaped) name is stored by its id
                data.realmId = realm.id;
            }

            entity = await findOneByIdOrNameKey(idOrName, this.repository, async (key) => {
                const where: Record<string, any> = { ...key };

                if (realm) {
                    where.realmId = realm.id;

                    return await this.repository.findOneBy(where);
                }

                if (where.id) {
                    // A UUID key names one specific row and needs no realm.
                    return await this.repository.findOneBy(where);
                }

                // Without a realm a name key addresses the row a create with
                // the same body would write: the actor's realm. An actor
                // without one cannot create here either, so it matches
                // nothing.
                const actorRealmId = this.getActorRealmId(actor);

                return actorRealmId ?
                    await this.repository.findOneBy({ ...where, realmId: actorRealmId }) :
                    null;
            });

            // Only a NAME key may upsert-create. A uuid key matching neither
            // an id nor a name is a 404 (creating would write a different id).
            if (!entity && (options.updateOnly || isUUID(idOrName))) {
                throw new EntityNotFoundError();
            }
        } else if (options.updateOnly) {
            throw new EntityNotFoundError();
        }

        let isSelfEdit = false;

        const isSelfTarget = !!entity &&
            !!actor.identity &&
            actor.identity.type === 'user' &&
            actor.identity.data.id === entity.id;

        if (entity) {
            try {
                await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_UPDATE });
            } catch (e) {
                if (!isSelfTarget) {
                    throw e;
                }

                isSelfEdit = true;
                await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_SELF_MANAGE });
            }

            group = ValidatorGroup.UPDATE;
        } else {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_CREATE });

            group = ValidatorGroup.CREATE;
        }

        const validated = await this.validator.run(data, { group });

        // A realm-bound row always has a realm, so null is "no value" like an
        // absent key: the actor realm fills it below. Dropping it also keeps
        // the join-column lookup off a null on a non-nullable column.
        if (validated.realmId === null) {
            const input: Partial<User> = validated;

            delete input.realmId;
        }

        await this.repository.validateRelations(validated);

        const credentialsService = new UserCredentialsService();

        if (entity) {
            // A changed address carries none of the old one's verification, and
            // `email` is NOT on the self-manage denylist, so without this a user
            // verifies their own address and then edits it to someone else's
            // while the claim keeps asserting `email_verified: true`: the very
            // account-linking takeover the claim is read for (#3519).
            //
            // The old value has to be re-read: the entity loaded above carries
            // no `email` at all, because the column is `select: false`. Read
            // BEFORE the merge below, which writes the new address onto that
            // same entity.
            //
            // An `emailVerified` that DIFFERS from the stored value is a
            // deliberate assertion and wins, so an admin can change the address
            // and vouch for the new one in one request. One merely ECHOED back
            // is not: `AUserForm` posts its whole reactive state on every save,
            // hydrated from the record it loaded, so treating presence alone as
            // an assertion made the rule unreachable from the console: every
            // address change there carried the stale `true` straight through.
            //
            // The record check of the write reads the address too, so it is
            // read whether the request carries one or not, and again with
            // every fresh row a retry authorizes against.
            let storedEmail = await this.readStoredEmail(entity.id);

            const addressChanged = !!validated.email &&
                typeof storedEmail !== 'undefined' &&
                storedEmail !== validated.email;

            const emailChanged = addressChanged && (
                typeof validated.emailVerified === 'undefined' ||
                validated.emailVerified === entity.emailVerified
            );

            const selfData = () => ({
                [BuiltInPolicyType.ATTRIBUTES]: validated,
                [BuiltInPolicyType.ATTRIBUTE_NAMES]: buildSelfWriteAttributeNames(validated),
            });

            if (isSelfEdit) {
                await evaluateUserWrite(actor, {
                    self: true,
                    realm: entity.realmId,
                    selfData,
                });
            }

            let password: string | undefined;

            const { id } = entity;

            let deactivated = false;
            let revocation: SessionRevocation | undefined;

            // Only the write runs inside the transaction. It pins one pooled
            // connection, and the permission evaluator, the join-column check
            // and the email re-read above each take their own from the same
            // pool, so wrapping them too deadlocks the DataSource under ten
            // concurrent saves. The fresh row is lock-read and this request's
            // patch merged onto it: TypeORM writes only the columns that
            // differ, so a concurrent writer's columns survive (#3526). A
            // fresh row that differs from the one authorized aborts the write,
            // and the attempt is authorized again against it.
            // A field echoed back with the value this request read is no
            // intent to change it (the console posts its whole form), and
            // writing it would overwrite a concurrent change. A retry still
            // compares against that first read, the one the caller saw.
            const read: Partial<User> = { ...entity };
            const requested: Partial<User> = { ...validated };

            for (const key of Object.keys(requested) as (keyof User)[]) {
                if (requested[key] === read[key]) {
                    delete requested[key];
                }
            }

            entity = await retryOnStaleRow({
                row: entity,
                reread: async () => {
                    const fresh = await this.repository.findOneBy({ id });

                    if (fresh) {
                        storedEmail = await this.readStoredEmail(id);
                    }

                    return fresh;
                },
            }, async (stored) => {
                const originalName = stored.name;
                const originalNameLocked = stored.nameLocked;
                const before: Partial<User> = { ...stored };
                const next = this.repository.merge(stored, requested);

                if (
                    requested.name &&
                    requested.name !== originalName
                ) {
                    if (requested.nameLocked) {
                        next.nameLocked = requested.nameLocked;
                    }

                    if (originalNameLocked && validated.nameLocked !== false) {
                        next.name = originalName;
                    }
                }

                // a USER_UPDATE grant not reaching the actor's own row falls
                // back to the self-manage policy, which judges the write alone
                if (!isSelfEdit) {
                    const grant = await evaluateUserWrite(actor, {
                        self: isSelfTarget,
                        realm: stored.realmId,
                        // The address rides on copies made for the check
                        // alone: on the snapshot it would read as a changed
                        // column to the write below, and on the row handed
                        // to save() it would be written.
                        update: () => this.evaluateUpdate(actor, PermissionName.USER_UPDATE, {
                            ...before,
                            email: storedEmail,
                        }, {
                            ...next,
                            ...requested,
                            email: typeof requested.email === 'undefined' ? storedEmail : requested.email,
                            ...(emailChanged ? { emailVerified: false } : {}),
                        }, { realm: (row) => row.realmId }),
                        selfData,
                    });

                    isSelfEdit = grant === 'self';
                }

                // Outside the write transaction below: this read would take a
                // second pooled connection while that one is pinned (#3526).
                if (validated.pathId) {
                    await assertPathAssignable(this.pathRepository, validated.pathId, stored.realmId);
                }

                if (!password && validated.password) {
                    password = await credentialsService.protect(validated.password);
                }

                const patch: Partial<User> = { ...requested };

                // The name-lock revert follows the echo rule: a stale
                // originalName must not overwrite a concurrent rename.
                if (next.name === originalName) {
                    delete patch.name;
                }

                if (emailChanged) {
                    patch.emailVerified = false;
                }

                if (password) {
                    patch.password = password;
                }

                // A reset code mailed before the change would undo it: the new
                // password, or the address the code was not sent to.
                if (addressChanged || password) {
                    patch.resetHash = null;
                    patch.resetExpires = null;
                }

                deactivated = patch.active === false;

                return this.repository.transaction(async (repository) => {
                    const current = await repository.findOneBy({ id });

                    if (!current) {
                        throw new EntityNotFoundError();
                    }

                    if (!isSelfEdit) {
                        assertRowUnchanged(before, current);

                        // the address the check read is no column of the
                        // snapshot, so it is compared on its own
                        const fresh = await repository.findOneByWithEmail({ id });

                        assertRowUnchanged(
                            { email: storedEmail ?? null },
                            { email: fresh?.email ?? null },
                        );
                    }

                    // The lock is re-checked against the FRESH row: a rename
                    // racing a concurrent nameLocked flip must still lose.
                    const { name: currentName, nameLocked: currentNameLocked } = current;
                    const merged = repository.merge(current, patch);

                    if (currentNameLocked && patch.name && validated.nameLocked !== false) {
                        merged.name = currentName;
                    }

                    const saved = await repository.save(merged);

                    // A deactivation ends every session of the user, and a
                    // new password every other one: a user changing its own
                    // keeps the session it did so with.
                    if ((deactivated || password) && this.sessionManager) {
                        const self = !deactivated &&
                            actor.identity?.type === 'user' &&
                            actor.identity.data.id === id;

                        revocation = await repository.recordSessionRevocation(
                            { sub: id, subKind: 'user' },
                            self ? this.requestContext?.()?.sessionId ?? undefined : undefined,
                        );
                    }

                    return saved;
                }, { lock: 'write-non-key' });
            });

            if (revocation) {
                await this.sessionManager?.completeRevocation(revocation);
            }

            return {
                entity,
                created: false,
            };
        }

        if (!validated.realmId) {
            const actorRealmId = this.getActorRealmId(actor);

            if (actorRealmId) {
                validated.realmId = actorRealmId;
            }
        }

        entity = this.repository.create(validated);

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.USER_CREATE,
            realm: entity.realmId ?? null,
            data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
        });

        if (validated.pathId) {
            await assertPathAssignable(this.pathRepository, validated.pathId, validated.realmId ?? null);
        }

        if (validated.password) {
            entity.password = await credentialsService.protect(validated.password);
        }

        await this.repository.save(entity);

        return {
            entity,
            created: true,
        };
    }

    async delete(
        id: string,
        actor: ActorContext,
    ): Promise<User> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_DELETE });

        if (
            actor.identity &&
            actor.identity.type === 'user' &&
            actor.identity.data.id === id
        ) {
            throw new ValidationError('The own user can not be deleted.');
        }

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        // the address is checked on a copy: the row is the one removed and
        // answered below. A policy may compare it, but a grant that withholds
        // its name does not keep the user from being deleted.
        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.USER_DELETE,
            realm: entity.realmId,
            data: {
                [BuiltInPolicyType.ATTRIBUTES]: {
                    ...entity,
                    email: await this.readStoredEmail(entity.id),
                },
                [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRecordAttributeNames(entity, userSchema)
                    .filter((name) => name !== 'email'),
            },
        });

        const { id: entityId } = entity;

        // before the row goes: the cascade would drop the sessions without
        // the back-channel logout and the cache drop a revoke performs; a
        // session left unrevoked keeps the user, so a repeat retries it
        const failed = await this.sessionManager?.revokeByOwner({ sub: entityId, subKind: 'user' }) ?? [];

        if (failed.length > 0) {
            throw new InternalError(`${failed.length} session(s) of the user could not be revoked, so the user was not deleted.`);
        }

        await this.repository.remove(entity);
        entity.id = entityId;

        return entity;
    }

    /**
     * The stored address of the user, which no write loads (the column is not
     * selected by default) and a record check still reads. Read apart from
     * the row a write saves, removes or answers, and without the other
     * columns that read loads.
     */
    protected async readStoredEmail(id: string): Promise<string | null | undefined> {
        const row = await this.repository.findOneByWithEmail({ id });

        return row ? row.email ?? null : undefined;
    }
}
