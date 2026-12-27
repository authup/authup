/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityManager, Repository } from 'typeorm';
import { SessionRevocationEntity } from '../../../../../adapters/database/domains/index.ts';
import type { ISessionRevocationRepository, SessionOwner, SessionRevocation } from '../../../../../core/index.ts';

/**
 * Record a pending revocation through the manager of the write that causes
 * it, so both are stored or neither is.
 */
export async function recordSessionRevocation(
    manager: EntityManager,
    owner: SessionOwner,
    keptSessionId?: string,
): Promise<SessionRevocation> {
    const repository = manager.getRepository(SessionRevocationEntity);

    return repository.save(repository.create({
        sub: owner.sub,
        subKind: owner.subKind,
        keptSessionId: keptSessionId ?? null,
    }));
}

export class SessionRevocationRepositoryAdapter implements ISessionRevocationRepository {
    protected repository: Repository<SessionRevocation>;

    constructor(repository: Repository<SessionRevocation>) {
        this.repository = repository;
    }

    async findAll(): Promise<SessionRevocation[]> {
        return this.repository.find({ order: { createdAt: 'ASC' } });
    }

    async removeById(id: string): Promise<void> {
        await this.repository.delete({ id });
    }
}
