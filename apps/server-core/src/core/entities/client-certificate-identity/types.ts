/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientCertificateIdentity } from '@authup/core-kit';
import type { ActorContext, EntityRepositoryFindManyResult, IEntityRepository } from '@authup/server-kit';

export interface IClientCertificateIdentityRepository extends IEntityRepository<ClientCertificateIdentity> {
    checkUniqueness(data: Partial<ClientCertificateIdentity>, existing?: ClientCertificateIdentity): Promise<void>;
}

export interface IClientCertificateIdentityService {
    getMany(query: Record<string, any>, actor: ActorContext): Promise<EntityRepositoryFindManyResult<ClientCertificateIdentity>>;
    getOne(id: string, actor: ActorContext): Promise<ClientCertificateIdentity>;
    create(data: Record<string, any>, actor: ActorContext): Promise<ClientCertificateIdentity>;
    delete(id: string, actor: ActorContext): Promise<ClientCertificateIdentity>;
}
