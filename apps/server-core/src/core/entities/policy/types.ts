/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyTypeDescription } from '@authup/core-http-kit';
import type { Policy } from '@authup/core-kit';
import type { ActorContext, IEntityRepository } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import type { IReadScoper } from '../../query/scope.ts';
import type { ClientOwnedReadOptions } from '../client/types.ts';

export type PolicyGetOneOptions = ClientOwnedReadOptions & {
    /**
     * Answer the policy's descendants as `children`, at any depth.
     */
    expanded?: boolean,
};

export interface IPolicyRepository extends IEntityRepository<Policy> {
    checkUniqueness(data: Partial<Policy>, existing?: Policy): Promise<void>;

    /**
     * Every policy below the given one, at any depth, the given one excluded.
     */
    findDescendants(entity: Policy): Promise<Policy[]>;

    /**
     * The given policy with its descendants as `children`, every node
     * carrying its options.
     */
    findDescendantsTree(entity: Policy): Promise<Policy>;

    /**
     * How many grants (`policyId`), client access gates (`accessPolicyId`)
     * and permission bindings reference one of the given policies.
     */
    countUses(ids: string[]): Promise<number>;

    deleteFromTree(entity: Policy): Promise<void>;

    /**
     * Run fn with a repository whose reads lock the rows they return
     * (mysql / postgres); a plain passthrough where rows cannot be locked.
     */
    transaction<R>(fn: (repository: IPolicyRepository) => Promise<R>): Promise<R>;
}

export interface IPolicyService extends IReadScoper {
    getMany(query: Record<string, any>, actor: ActorContext): Promise<EntityRepositoryFindManyResult<Policy>>;
    getOne(idOrName: string, actor: ActorContext, options?: PolicyGetOneOptions): Promise<Policy>;
    getTypes(actor: ActorContext): Promise<PolicyTypeDescription[]>;
    create(data: Record<string, any>, actor: ActorContext): Promise<Policy>;
    update(idOrName: string, data: Record<string, any>, actor: ActorContext): Promise<Policy>;
    save(
        idOrName: string | undefined,
        data: Record<string, any>,
        actor: ActorContext,
        options?: { updateOnly?: boolean },
    ): Promise<{
        entity: Policy,
        created: boolean,
    }>;
    delete(id: string, actor: ActorContext): Promise<Policy>;
}
