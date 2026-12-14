/*
 * Copyright (c) 2025-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RecordRealm } from '@authup/access';
import type { ObjectLiteral } from '@authup/kit';
import type { IQuery } from '@rapiq/core';

/**
 * The pagination actually applied to a list query — mirrors the
 * pagination block a rapiq adapter reports back (limit/offset).
 */
export type EntityRepositoryPaginationMeta = {
    limit?: number,
    offset?: number
};

export type EntityRepositoryFindManyResult<T> = {
    data: T[],
    meta: EntityRepositoryPaginationMeta & {
        total: number
    }
};

/** Narrows a single-record read of `IEntityRepository`. */
export type EntityRepositoryLookupOptions = {
    /**
     * The realm (id or name) a name is looked up in. Absent leaves the
     * realm open.
     */
    realmKey?: string,
};

export interface IEntityRepository<
    T extends ObjectLiteral = ObjectLiteral,
> {
    findMany(query: IQuery): Promise<EntityRepositoryFindManyResult<T>>;

    findOneById(id: string) : Promise<T | null>;

    findOneByName(name: string, options?: EntityRepositoryLookupOptions) : Promise<T | null>;

    findOneByIdOrName(idOrName: string, options?: EntityRepositoryLookupOptions): Promise<T | null>;

    findManyBy(where: Record<string, any>): Promise<T[]>;

    findOneBy(where: Record<string, any>): Promise<T | null>;

    create(data: Partial<T>): T;

    merge(entity: T, data: Partial<T>): T;

    save(entity: T): Promise<T>;

    remove(entity: T): Promise<void>;

    validateJoinColumns(data: Partial<T>): Promise<void>;
}

/** How `AbstractEntityService.evaluateUpdate` reads each evaluated row. */
export type EntityUpdateEvaluationResolvers = {
    /** The record's realm (`null` = global row, `false` = a resource of no realm) for this row. */
    realm: (row: Record<string, any>) => RecordRealm | false,
    /** The client owning this row (`null` = none); absent leaves `clientMatch` unset. */
    owner?: (row: Record<string, any>) => string | null,
};

/** A junction's owner realm, read from a column of the junction row. */
export type JunctionOwnerRealmColumn = {
    key: string,
    realm?: never,
};

/**
 * A junction's owner realm for an owner pinned to one realm that carries no
 * realm column: the realm itself, or a resolver per row. `false` names an
 * owner that truly belongs to no realm (`evaluateRecord`'s `realm: false`):
 * every grant's realm reach neutral-passes for it. `null` (a global owner)
 * is the safe default; never write `e.realmId ?? false`, which turns a row
 * with a missing realm into one that skips realm matching.
 */
export type JunctionOwnerRealmResolved = {
    realm: string | null | false | ((entity: Record<string, any>) => string | null | false),
    key?: never,
};

/** Where `JunctionEntityService` reads the owner realm of a row from. */
export type JunctionOwnerRealm = JunctionOwnerRealmColumn | JunctionOwnerRealmResolved;
