/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityProvider, IdentityProviderProtocol } from '@authup/core-kit';
import type { ActorContext, EntityRepositoryLookupOptions, IEntityRepository } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import type { RealmReadOptions } from '../realm/types.ts';

export type IdentityProviderSaveOptions = {
    /**
     * The write changes the provider's protocol: the stored settings of
     * every other protocol are deleted. Otherwise a setting the write does
     * not carry is kept, and one carried as `null` is deleted.
     */
    protocolSwitch?: boolean,
};

export interface IIdentityProviderRepository extends IEntityRepository<IdentityProvider> {
    checkUniqueness(data: Partial<IdentityProvider>, existing?: IdentityProvider): Promise<void>;

    save(entity: IdentityProvider, options?: IdentityProviderSaveOptions): Promise<IdentityProvider>;

    findByProtocol(protocol: IdentityProviderProtocol, options?: EntityRepositoryLookupOptions): Promise<IdentityProvider[]>;
}

export interface IIdentityProviderService {
    getMany(query: Record<string, any>, actor: ActorContext): Promise<EntityRepositoryFindManyResult<IdentityProvider>>;
    getOne(idOrName: string, actor: ActorContext, options?: RealmReadOptions): Promise<IdentityProvider>;
    create(data: Record<string, any>, actor: ActorContext): Promise<IdentityProvider>;
    update(idOrName: string, data: Record<string, any>, actor: ActorContext): Promise<IdentityProvider>;
    save(
        idOrName: string | undefined,
        data: Record<string, any>,
        actor: ActorContext,
        options?: { updateOnly?: boolean },
    ): Promise<{ entity: IdentityProvider, created: boolean }>;
    delete(id: string, actor: ActorContext): Promise<IdentityProvider>;
}
