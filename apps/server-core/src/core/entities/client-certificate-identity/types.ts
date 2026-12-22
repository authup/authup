/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientCertificateIdentity, TrustAnchor } from '@authup/core-kit';
import type { ActorContext, IEntityRepository } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';

export interface IClientCertificateIdentityRepository extends IEntityRepository<ClientCertificateIdentity> {
    checkUniqueness(data: Partial<ClientCertificateIdentity>, existing?: ClientCertificateIdentity): Promise<void>;

    /**
     * The trust anchor, locked until the transaction ends: deleting it takes
     * the same lock. To be called on the repository of a `transaction`.
     */
    lockTrustAnchor(id: string): Promise<TrustAnchor | null>;

    transaction<R>(fn: (repository: IClientCertificateIdentityRepository) => Promise<R>): Promise<R>;
}

export interface IClientCertificateIdentityService {
    getMany(query: Record<string, any>, actor: ActorContext): Promise<EntityRepositoryFindManyResult<ClientCertificateIdentity>>;
    getOne(id: string, actor: ActorContext): Promise<ClientCertificateIdentity>;
    create(data: Record<string, any>, actor: ActorContext): Promise<ClientCertificateIdentity>;
    delete(id: string, actor: ActorContext): Promise<ClientCertificateIdentity>;
}
