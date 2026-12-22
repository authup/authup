/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Realm } from '@authup/core-kit';
import type { ActorContext, IEntityRepository } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';

/** Narrows a single-record read of a realm-bound entity by id or name. */
export type RealmReadOptions = {
    /**
     * The realm (id or name) a name is looked up in. Absent leaves the
     * realm open.
     */
    realmKey?: string,
};

export interface IRealmRepository extends IEntityRepository<Realm> {
    /**
     * @throws InternalError when withFallback is set but the master realm does not exist
     * (a violated provisioning invariant, not a client fault).
     */
    resolve(id: string | undefined, withFallback: true): Promise<Realm>;
    resolve(id: string | undefined, withFallback?: boolean): Promise<Realm | null>;

    /**
     * Resolve a realm key (UUID or name) to a realm id for use in a
     * realmId predicate. A UUID key naming no realm id is tried as a name
     * (a realm name may be shaped like a uuid) and, naming neither, is
     * returned as-is (binding an unknown UUID matches zero rows, fail-closed
     * by construction). A name key resolves through the canonicalizing
     * findOneByName; null means "no such realm" and the caller MUST fail
     * closed (return null / [] / throw), never drop the predicate.
     */
    resolveId(key: string): Promise<string | null>;

    /**
     * Resolve the realm a request BODY names (id or name). A key that names
     * no realm is a malformed request rather than a missing row.
     *
     * @throws ValidationError when the key references no existing realm.
     */
    resolveOrFail(key: string): Promise<Realm>;

    /**
     * Load the realm settings (#4004) onto realms read for a caller. The
     * lookups above never carry them.
     */
    loadSettings(entities: Realm[]): Promise<void>;
}

export interface IRealmService {
    getMany(query: Record<string, any>): Promise<EntityRepositoryFindManyResult<Realm>>;
    getOne(idOrName: string): Promise<Realm>;
    create(data: Record<string, any>, actor: ActorContext): Promise<Realm>;
    update(idOrName: string, data: Record<string, any>, actor: ActorContext): Promise<Realm>;
    save(
        idOrName: string | undefined,
        data: Record<string, any>,
        actor: ActorContext,
        options?: { updateOnly?: boolean },
    ): Promise<{
        entity: Realm,
        created: boolean
    }>;
    delete(id: string, actor: ActorContext): Promise<Realm>;
}
