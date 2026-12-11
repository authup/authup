/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { UserAttribute } from '@authup/core-kit';
import type { ActorContext, EntityRepositoryFindManyResult, IEntityRepository  } from '@authup/server-kit';

export interface IUserAttributeRepository extends IEntityRepository<UserAttribute> {

}

export interface IUserAttributeService {
    getMany(query: Record<string, any>, actor: ActorContext): Promise<EntityRepositoryFindManyResult<UserAttribute>>;
    getOne(id: string, actor: ActorContext): Promise<UserAttribute>;
    create(data: Record<string, any>, actor: ActorContext): Promise<UserAttribute>;
    update(id: string, data: Record<string, any>, actor: ActorContext): Promise<UserAttribute>;
    delete(id: string, actor: ActorContext): Promise<UserAttribute>;
}

export type UserAttributeWriteInput = {
    /**
     * The write targets the actor's own user.
     */
    self: boolean,
    /**
     * The realm of the user the write changes.
     */
    realm: string | null,
    /**
     * The USER_UPDATE evaluation of the write at record level.
     */
    update: () => Promise<void>,
    /**
     * The custom attributes the write sets, a removed key as null.
     */
    attributes: Record<string, unknown>,
};
