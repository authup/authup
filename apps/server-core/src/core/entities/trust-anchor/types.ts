/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TrustAnchor } from '@authup/core-kit';
import type { ActorContext, EntityRepositoryLookupOptions, IEntityRepository } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import type { RealmReadOptions } from '../realm/types.ts';
import type { IReadScoper } from '../../query/scope.ts';

export interface ITrustAnchorRepository extends IEntityRepository<TrustAnchor> {
    checkUniqueness(data: Partial<TrustAnchor>, existing?: TrustAnchor): Promise<void>;

    findOneByIdOrName(idOrName: string, options?: EntityRepositoryLookupOptions): Promise<TrustAnchor | null>;

    /**
     * How many client certificate identities name the anchor. The foreign key
     * cascades, so a delete must refuse a used anchor itself.
     */
    countUses(id: string): Promise<number>;

    transaction<R>(fn: (repository: ITrustAnchorRepository) => Promise<R>): Promise<R>;
}

export type TrustAnchorAuditFields = Pick<TrustAnchor, 'name' | 'enabled'>;

export type TrustAnchorRemoveOptions = {
    /**
     * Throws when the locked row must not be removed.
     */
    assert?: (current: TrustAnchor) => void,

    /**
     * How the refusal of an anchor in use names it.
     */
    label?: string,
};

export type TrustAnchorServiceReadOptions = {
    /**
     * Route-scoped realm (nested `/realms/:realmId/trust-anchors`
     * mount) — appended onto the decoded query IR as a
     * non-displaceable `realmId` condition.
     */
    realmId?: string,
};

export interface ITrustAnchorService extends IReadScoper {
    getMany(
        query: Record<string, any>,
        actor: ActorContext,
        options?: TrustAnchorServiceReadOptions,
    ): Promise<EntityRepositoryFindManyResult<TrustAnchor>>;
    getOne(idOrName: string, actor: ActorContext, options?: RealmReadOptions): Promise<TrustAnchor>;
    create(data: Record<string, any>, actor: ActorContext): Promise<TrustAnchor>;
    update(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
        options?: RealmReadOptions,
    ): Promise<TrustAnchor>;
    delete(id: string, actor: ActorContext): Promise<TrustAnchor>;
}
