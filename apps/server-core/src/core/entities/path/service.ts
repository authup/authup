/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ScopeQueryOptions, ScopedQuery } from '@authup/access';
import {
    BuiltInPolicyType,
    appendQueryConditions,
    evaluateRecord,
    evaluateRecordOneOf,
    isPermissionAttributesError,
    omitRecordAttributes,
    readScoped,
    scopeQuery,
} from '@authup/access';
import { eq } from '@rapiq/core';
import type { IQuery } from '@rapiq/core';
import { ValidatorGroup, isPropertySet } from '@authup/kit';
import { EntityNotFoundError, ValidationError } from '@authup/errors';
import {
    PathValidator,
    PermissionName,
} from '@authup/core-kit';
import type { Path } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import {
    AbstractEntityService,
    StaleRowSignal,
    assertRowUnchanged,
    retryOnStaleRow,
} from '@authup/server-kit';
import { findOneByIdOrNameKey } from '../id-or-name.ts';
import { buildRealmLookupOptions, isSameRealm } from '../realm/helpers.ts';
import type { IRealmRepository, RealmReadOptions } from '../realm/types.ts';
import type { IPathRepository, IPathService, PathReadOptions } from './types.ts';
import { assertPathBounds, buildPathForParent } from './helpers.ts';
import {
    decodeQuery,
    readRecordAttributeNames,
    readRequestAttributeNames,
    trimReachCheckFields,
    widenToSchema,
} from '../../query/index.ts';
import { pathSchema } from './schema.ts';

export type PathServiceContext = {
    repository: IPathRepository;
    realmRepository: IRealmRepository;
};

const PERMISSION_NAMES = [
    PermissionName.PATH_READ,
    PermissionName.PATH_UPDATE,
    PermissionName.PATH_DELETE,
];

const READ_SCOPE: ScopeQueryOptions = {
    names: PERMISSION_NAMES,
    widen: widenToSchema(pathSchema),
    schema: pathSchema,
};

export class PathService extends AbstractEntityService implements IPathService {
    protected repository: IPathRepository;

    protected realmRepository: IRealmRepository;

    protected validator: PathValidator;

    constructor(ctx: PathServiceContext) {
        super();
        this.repository = ctx.repository;
        this.realmRepository = ctx.realmRepository;
        this.validator = new PathValidator();
    }

    async scopeRead(query: IQuery, actor: ActorContext): Promise<ScopedQuery> {
        return scopeQuery(query, actor.permissionEvaluator, READ_SCOPE);
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
        options: PathReadOptions = {},
    ): Promise<EntityRepositoryFindManyResult<Path>> {
        let parsed = await decodeQuery(query, {
            schema: pathSchema,
            actor,
        });

        if (options.realmId) {
            parsed = appendQueryConditions(parsed, eq('realmId', options.realmId));
        }

        // the gate is shared with the entity's statistic (scopeRead): a reach
        // that lowers runs as WHERE, so pagination and totals stay exact
        return readScoped(parsed, actor.permissionEvaluator, {
            ...READ_SCOPE,
            execute: (scoped) => this.repository.findMany(scoped),
            recordTarget: (row, scope) => ({
                realm: row.realmId,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: row,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRequestAttributeNames(row, pathSchema, scope.query),
                },
            }),
            finish: (rows, scope) => trimReachCheckFields(rows, scope.query),
        });
    }

    async getOne(
        id: string,
        actor: ActorContext,
        options?: RealmReadOptions,
    ): Promise<Path> {
        await actor.permissionEvaluator.preEvaluateOneOf({ name: PERMISSION_NAMES });

        let entity = await this.findOneByKeyOrFail(id, options);

        try {
            await evaluateRecordOneOf(actor.permissionEvaluator, {
                name: PERMISSION_NAMES,
                realm: entity.realmId,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: entity,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRecordAttributeNames(entity, pathSchema),
                },
            });
        } catch (e) {
            if (!isPermissionAttributesError(e)) {
                throw e;
            }

            entity = omitRecordAttributes(entity, e.names);
        }

        return entity;
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<Path> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.PATH_CREATE });

        const validated = await this.validator.run(data, { group: ValidatorGroup.CREATE });

        await this.repository.validateRelations(validated);

        // no realm is a global folder
        const realmId = validated.realmId ?? null;
        const parentId = validated.parentId ?? null;

        // The gate and the uniqueness check run OUTSIDE the transaction for
        // the pool reason the update path documents (#3526), on the path the
        // parent yields as it reads now. A transaction whose locked parent
        // yields another path aborts, and the attempt is authorized again:
        // a rename of an ANCESTOR commits between the two reads, and the row
        // would otherwise be written under a path no policy saw.
        return retryOnStaleRow({
            row: { parent: await this.resolveParent(this.repository, parentId, realmId) },
            reread: async () => ({ parent: await this.resolveParent(this.repository, parentId, realmId) }),
        }, async ({ parent }) => {
            // the validator omits an absent optional key, so a root folder is
            // stamped explicitly rather than left undefined: the created record
            // must read like a later fetch of the same row
            const input = {
                ...validated,
                realmId,
                parentId: parent ? parent.id : null,
                path: buildPathForParent(parent, validated.name),
            };

            assertPathBounds(input.path);

            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.PATH_CREATE,
                realm: realmId,
                data: { [BuiltInPolicyType.ATTRIBUTES]: input },
            });

            await this.repository.checkUniqueness(input);

            // The parent is resolved AGAIN inside the transaction, under a
            // row lock: nothing recomputes a stored path later, so a row
            // written with a path its own parent chain contradicts stays
            // desynced, and the subtree prefix then finds it under neither
            // name.
            return this.repository.transaction(async (repository) => {
                const parentLocked = await this.resolveParent(repository, parentId, realmId);

                if (buildPathForParent(parentLocked, validated.name) !== input.path) {
                    throw new StaleRowSignal();
                }

                return repository.save(repository.create(input));
            }, { lock: 'write-non-key' });
        });
    }

    async update(
        id: string,
        data: Record<string, any>,
        actor: ActorContext,
        options?: RealmReadOptions,
    ): Promise<Path> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.PATH_UPDATE });

        const entity = await this.findOneByKeyOrFail(id, options);

        const validated = await this.validator.run(data, { group: ValidatorGroup.UPDATE });

        // The gate and the uniqueness check run on the row as it reads now,
        // OUTSIDE the transaction: the evaluator's grant loads and
        // checkUniqueness each take a pooled connection of their own, and
        // holding one while a transaction pins another deadlocks the pool
        // under concurrency (issue #3526). A transaction that finds the row or
        // its next path changed aborts, and the attempt is authorized again.
        return retryOnStaleRow({
            row: entity,
            reread: () => this.repository.findOneBy({ id: entity.id }),
        }, async (stored) => {
            const resolved = await this.resolveNextPath(this.repository, stored, validated);

            await this.evaluateUpdate(
                actor,
                PermissionName.PATH_UPDATE,
                stored,
                {
                    ...stored,
                    ...validated,
                    path: resolved.path,
                },
                { realm: (row) => row.realmId },
            );

            if (resolved.path !== stored.path) {
                await this.repository.checkUniqueness({
                    path: resolved.path,
                    realmId: stored.realmId,
                }, stored);
            }

            return this.repository.transaction(async (repository) => {
                // The row is re-read inside the transaction and everything the
                // write depends on is recomputed from it. Merging onto the copy
                // loaded above would write that copy's path back: a concurrent
                // rename of the same folder commits between the two reads, this
                // request derives its `nextPath` from the old name, sees no
                // change and rewrites no descendant, and the folder lands back
                // at its old path while its children stay under the new one.
                //
                // The repository handed over here locks what it reads, so the
                // row, its resolved parent and the descendant set are all held
                // for the transaction: a rename of an ANCESTOR is the race the
                // re-read alone cannot see, since the two requests read
                // different rows.
                const current = await repository.findOneBy({ id: stored.id });

                if (!current) {
                    throw new EntityNotFoundError();
                }

                assertRowUnchanged(stored, current);

                const {
                    name,
                    parentId,
                    path: nextPath,
                } = await this.resolveNextPath(
                    repository,
                    current,
                    validated,
                );

                if (nextPath !== resolved.path) {
                    throw new StaleRowSignal();
                }

                const previousPath = current.path;
                const descendants = nextPath === previousPath ?
                    [] :
                    await repository.findDescendants(current);

                // every bound is asserted before the first write, so a
                // descendant whose new path is too long can not leave the
                // subtree half rewritten
                assertPathBounds(nextPath);

                const rewritten = descendants.map((descendant) => {
                    const path = `${nextPath}${descendant.path.slice(previousPath.length)}`;

                    assertPathBounds(path);

                    return { descendant, path };
                });

                // The rows filed under a folder follow it by id and are not
                // touched.
                for (const item of rewritten) {
                    item.descendant.path = item.path;
                }

                await repository.saveMany(rewritten.map((item) => item.descendant));

                const merged = repository.merge(current, {
                    ...validated,
                    name,
                    parentId,
                    path: nextPath,
                });

                return repository.save(merged);
            }, { lock: 'write-non-key' });
        });
    }

    async delete(
        id: string,
        actor: ActorContext,
        options?: RealmReadOptions,
    ): Promise<Path> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.PATH_DELETE });

        const entity = await this.findOneByKeyOrFail(id, options);

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.PATH_DELETE,
            realm: entity.realmId,
            data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
        });

        const { id: entityId } = entity;

        await this.repository.remove(entity);
        entity.id = entityId;

        return entity;
    }

    /**
     * The folder a key addresses: an id names one row, a full path the folder
     * of the given realm, or the global folder without one. The repository's
     * name lookup matches `path`, never the single segment `name`.
     */
    protected async findOneByKeyOrFail(key: string, options: RealmReadOptions = {}): Promise<Path> {
        const entity = await findOneByIdOrNameKey(key, this.repository, async (where) => {
            if (where.id) {
                return this.repository.findOneBy(where);
            }

            if (options.realmKey) {
                return this.repository.findOneByName(key, buildRealmLookupOptions(options));
            }

            return this.repository.findOneBy({ path: key, realmId: null });
        });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        return entity;
    }

    /**
     * The name, the parent and the derived path an update would write, read
     * through the repository it is given: the transaction hands over one bound
     * to itself, so the checks decide on the rows that write will see.
     */
    protected async resolveNextPath(
        repository: IPathRepository,
        entity: Path,
        validated: Record<string, any>,
    ): Promise<{
        name: string,
        parentId: string | null,
        path: string
    }> {
        const name = validated.name ?? entity.name;
        const parentId = isPropertySet(validated, 'parentId') ?
            (validated.parentId ?? null) :
            entity.parentId;

        const parent = await this.resolveParent(repository, parentId, entity.realmId);

        if (
            parent &&
            (
                parent.id === entity.id ||
                parent.path === entity.path ||
                parent.path.startsWith(`${entity.path}/`)
            )
        ) {
            throw new ValidationError('A path can not be moved under itself.');
        }

        return {
            name,
            parentId,
            path: buildPathForParent(parent, name),
        };
    }

    protected async resolveParent(
        repository: IPathRepository,
        parentId: string | null,
        realmId: string | null,
    ): Promise<Path | null> {
        if (!parentId) {
            return null;
        }

        const parent = await repository.findOneById(parentId);

        if (!parent) {
            throw new ValidationError('The parent path does not exist.');
        }

        if (!isSameRealm(parent.realmId, realmId)) {
            throw new ValidationError('The parent path belongs to another realm.');
        }

        return parent;
    }
}
