/*
 * Copyright (c) 2025.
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
    reachesRecord,
    reachesRecordOneOf,
} from '@authup/access';
import { EntityNotFoundError, ValidationError } from '@authup/errors';
import { eq, inArray, or } from '@rapiq/core';
import { PermissionName, UserAttributeName } from '@authup/core-kit';
import type { UserAttribute } from '@authup/core-kit';
import { ValidatorGroup, isObject } from '@authup/kit';
import { buildErrorMessageForAttribute } from 'validup';
import type { ActorContext, EntityRepositoryFindManyResult  } from '@authup/server-kit';
import { AbstractEntityService } from '@authup/server-kit';
import type { IUserAttributeRepository, IUserAttributeService } from './types.ts';
import {
    decodeQuery,
    readResponseAttributeNames,
    redactUnreachedRelations,
    widenSparseRootProjection,
} from '../../query/index.ts';
import { userAttributeSchema } from './schema.ts';
import { EntityAttributeValidator, buildSelfWriteAttributeNames } from '../attribute/index.ts';

const PROPERTY_NAMES : ReadonlySet<unknown> = new Set(Object.values(UserAttributeName));

const READ_PERMISSION_NAMES : string[] = [PermissionName.USER_READ, PermissionName.USER_UPDATE];

/**
 * `locale` and `colorMode` are user fields written through the user: a
 * custom row of the same name would never reach the claims, so a client
 * still writing the preferences as rows is told instead of answered with a
 * row nothing reads.
 */
function assertNoPropertyName(name: unknown) : void {
    if (PROPERTY_NAMES.has(name)) {
        throw new ValidationError(`'${name}' is a user field: write it through the user, not as an attribute.`);
    }
}

export type UserAttributeServiceContext = {
    repository: IUserAttributeRepository;
};

/**
 * A self write of a custom attribute changes the user's `attributes`: the
 * self-manage policy judges it like a self-edit of the user carrying it.
 */
function buildSelfWriteData(attributes: Record<string, unknown>): Record<string, any> {
    const record = { attributes };

    return {
        [BuiltInPolicyType.ATTRIBUTES]: record,
        [BuiltInPolicyType.ATTRIBUTE_NAMES]: buildSelfWriteAttributeNames(record),
    };
}

export class UserAttributeService extends AbstractEntityService implements IUserAttributeService {
    protected repository: IUserAttributeRepository;

    protected validator: EntityAttributeValidator;

    constructor(ctx: UserAttributeServiceContext) {
        super();
        this.repository = ctx.repository;
        this.validator = new EntityAttributeValidator();
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<UserAttribute>> {
        await actor.permissionEvaluator.preEvaluateOneOf({
            name: [
                ...READ_PERMISSION_NAMES,
                PermissionName.USER_SELF_MANAGE,
            ],
        });

        const parsed = await decodeQuery(query, { schema: userAttributeSchema, actor });

        // Compile the foreign-row gate into a row condition (#3286 phase 3),
        // mirroring canReachUserAttribute: own rows (the actor's userId) are
        // always readable, foreign rows require USER_READ or USER_UPDATE.
        // USER_SELF_MANAGE is deliberately not compiled: its ATTRIBUTE_NAMES
        // denylist policy is non-lowerable, and the self leg is the ownership
        // term anyway. A non-expressible policy falls back to the per-row loop.
        // A grant policy is written against the user, not this row, so
        // naming the realm column keeps it off the attribute table: such a
        // grant is decided per row, its reach still pushes down.
        const compiled = await actor.permissionEvaluator.compile({
            name: READ_PERMISSION_NAMES,
            realmAttributeName: 'realmId',
        });

        if (compiled.verdict !== 'post') {
            const self = actor.identity && actor.identity.type === 'user' ?
                eq('userId', actor.identity.data.id) :
                null;

            let scoped = parsed;

            if (compiled.verdict === 'deny') {
                scoped = appendQueryConditions(parsed, self ?? inArray('id', []));
            } else if (compiled.verdict === 'conditional') {
                scoped = appendQueryConditions(
                    parsed,
                    self ? or(self, compiled.condition) : compiled.condition,
                );
            }

            const result = await this.repository.findMany(scoped);

            return { ...result, data: await redactUnreachedRelations(result.data, scoped, userAttributeSchema, actor) };
        }

        // the rows are evaluated one by one, each on its whole default row
        const widened = widenSparseRootProjection(parsed, userAttributeSchema, ['realmId', 'userId']);
        const {
            data: entities,
            meta,
        } = await this.repository.findMany(widened);

        const data: UserAttribute[] = [];

        for (const entity of entities) {
            const canRead = await this.canReachUserAttribute(
                actor,
                entity,
                READ_PERMISSION_NAMES,
                readResponseAttributeNames(entity, widened),
            );

            if (canRead) {
                data.push(entity);
            }
        }

        return {
            data: await redactUnreachedRelations(data, widened, userAttributeSchema, actor),
            meta,
        };
    }

    async getOne(
        id: string,
        actor: ActorContext,
    ): Promise<UserAttribute> {
        await actor.permissionEvaluator.preEvaluateOneOf({
            name: [
                ...READ_PERMISSION_NAMES,
                PermissionName.USER_SELF_MANAGE,
            ],
        });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        const canRead = await this.canReachUserAttribute(actor, entity, READ_PERMISSION_NAMES);

        if (!canRead) {
            throw new PermissionError();
        }

        return entity;
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<UserAttribute> {
        // A body may name the owner through the `user` relation, but only its
        // ID is taken and the object itself is dropped before anything reads
        // it: with no join column to resolve it from, `validateJoinColumns`
        // keeps such an object VERBATIM, and its `realmId` would then gate
        // USER_UPDATE against a realm of the caller's choosing. Reduced to the
        // id, the realm comes from the row the join-column validation loads,
        // which is the only realm the row may carry. A `userId` alongside it
        // wins, the precedence a route realm already takes over a body one.
        //
        // An object naming no id is REFUSED rather than ignored: dropping it
        // would leave no target at all, which turns `isSelfTarget` true and
        // lands the row on the CALLER under a 201 -- an owner silently swapped
        // for another. Saying `user` at all has to mean naming one.
        if (typeof data.user !== 'undefined') {
            const relationId = isObject(data.user) ? data.user.id : undefined;

            if (!relationId && !data.userId) {
                throw new ValidationError('The user-attribute owner must be named by userId.');
            }

            data.userId = data.userId || relationId;
        }

        delete data.user;

        const targetUserId: string | undefined = data.userId;

        const isSelfTarget = !!actor.identity &&
            actor.identity.type === 'user' &&
            (!targetUserId || targetUserId === actor.identity.data.id);

        let isSelfFallback = false;

        try {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_UPDATE });
        } catch (e) {
            if (!isSelfTarget) {
                throw e;
            }

            isSelfFallback = true;
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_SELF_MANAGE });
        }

        Object.assign(data, await this.validator.run(data, { group: ValidatorGroup.CREATE }));

        assertNoPropertyName(data.name);

        await this.repository.validateJoinColumns(data);

        if (data.user) {
            data.realmId = data.user.realmId;
        } else if (
            actor.identity &&
            actor.identity.type === 'user'
        ) {
            data.userId = actor.identity.data.id;
            data.realmId = actor.identity.data.realmId;
        } else {
            throw new ValidationError(buildErrorMessageForAttribute('userId'));
        }

        const entity = this.repository.create({
            name: data.name,
            value: data.value,
            userId: data.userId,
            realmId: data.realmId,
        });

        if (isSelfFallback) {
            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.USER_SELF_MANAGE,
                realm: entity.realmId,
                // the write as it changes the user: one key of its custom
                // attributes, so the self-manage denylist of user columns
                // never matches an operator key that shares a column name
                data: buildSelfWriteData({ [data.name]: data.value }),
            });
        } else {
            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.USER_UPDATE,
                realm: entity.realmId,
                data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
            });
        }

        await this.repository.save(entity);

        return entity;
    }

    async update(
        id: string,
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<UserAttribute> {
        Object.assign(data, await this.validator.run(data, { group: ValidatorGroup.UPDATE }));

        assertNoPropertyName(data.name);

        await this.repository.validateJoinColumns(data);

        let entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        const isSelfTarget = !!actor.identity &&
            actor.identity.type === 'user' &&
            actor.identity.data.id === entity.userId;

        let isSelfFallback = false;

        try {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_UPDATE });
        } catch (e) {
            if (!isSelfTarget) {
                throw e;
            }

            isSelfFallback = true;
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_SELF_MANAGE });
        }

        // Only the name and value are writable: the id, the owner and the
        // user-derived realmId are IMMUTABLE on update. isSelfTarget was
        // decided from the ORIGINAL owner, a body realmId would pick the realm
        // USER_UPDATE is gated against, and a body id would retarget the save
        // onto another row. To move an attribute, delete + recreate.
        const before: UserAttribute = { ...entity };

        const patch: Partial<UserAttribute> = {};

        if (typeof data.name !== 'undefined') {
            patch.name = data.name;
        }

        if (typeof data.value !== 'undefined') {
            patch.value = data.value;
        }

        entity = this.repository.merge(entity, patch);

        // A USER_UPDATE grant decides at record level; on the actor's own
        // row a refusal falls back to the self-manage policy, as when the
        // grant is not held at all.
        if (!isSelfFallback) {
            try {
                await this.evaluateUpdate(actor, PermissionName.USER_UPDATE, before, entity, { realm: (row) => row.realmId });
            } catch (e) {
                if (!isSelfTarget || !isPermissionError(e)) {
                    throw e;
                }

                isSelfFallback = true;
                await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_SELF_MANAGE });
            }
        }

        if (isSelfFallback) {
            // a rename removes the stored key and writes the new one: the
            // policy judges both, the stored row and the updated row
            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.USER_SELF_MANAGE,
                realm: before.realmId,
                data: buildSelfWriteData({
                    ...(before.name !== entity.name ? { [before.name]: null } : {}),
                    [entity.name]: entity.value,
                }),
            });
        }

        await this.repository.save(entity);

        return entity;
    }

    async delete(
        id: string,
        actor: ActorContext,
    ): Promise<UserAttribute> {
        await actor.permissionEvaluator.preEvaluateOneOf({
            name: [
                PermissionName.USER_UPDATE,
                PermissionName.USER_SELF_MANAGE,
            ],
        });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        const canDelete = await this.canReachUserAttribute(actor, entity, PermissionName.USER_UPDATE);

        if (!canDelete) {
            throw new PermissionError();
        }

        const isSelfTarget = !!actor.identity &&
            actor.identity.type === 'user' &&
            actor.identity.data.id === entity.userId;

        // the own row is deleted under a USER_UPDATE grant only when the
        // grant reaches this record; otherwise the self-manage policy decides
        if (isSelfTarget) {
            const viaUpdate = await reachesRecord(actor.permissionEvaluator, {
                name: PermissionName.USER_UPDATE,
                realm: entity.realmId,
                data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
            });

            if (!viaUpdate) {
                await evaluateRecord(actor.permissionEvaluator, {
                    name: PermissionName.USER_SELF_MANAGE,
                    realm: entity.realmId,
                    data: buildSelfWriteData({ [entity.name]: null }),
                });
            }
        }

        const { id: entityId } = entity;

        await this.repository.remove(entity);
        entity.id = entityId;

        return entity;
    }

    private async canReachUserAttribute(
        actor: ActorContext,
        entity: UserAttribute,
        name: string | string[],
        attributeNames?: string[],
    ): Promise<boolean> {
        const isMe = actor.identity &&
            actor.identity.type === 'user' &&
            actor.identity.data.id === entity.userId;

        if (isMe) {
            return true;
        }

        const ctx = {
            name,
            realm: entity.realmId,
            data: {
                [BuiltInPolicyType.ATTRIBUTES]: entity,
                ...(attributeNames ? { [BuiltInPolicyType.ATTRIBUTE_NAMES]: attributeNames } : {}),
            },
        };

        return Array.isArray(name) ?
            reachesRecordOneOf(actor.permissionEvaluator, ctx) :
            reachesRecord(actor.permissionEvaluator, ctx);
    }
}
