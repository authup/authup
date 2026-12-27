/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Role, User } from '@authup/core-kit';
import type { IQuery } from '@rapiq/core';
import type { Grant } from '@authup/access';
import { MemoryEntityRepository } from '@repoly/memory';
import type { EntityRepositoryLookupOptions, EntityRepositoryTransactionOptions } from 'repoly';
import type { IUserRepository } from '../../../../../src/core/entities/user/types.ts';
import type { SessionOwner, SessionRevocation } from '../../../../../src/core/authentication/session/types.ts';
import { buildFakeSessionRevocation } from '../../helpers/fake-session-manager.ts';

export class FakeUserRepository extends MemoryEntityRepository<User> implements IUserRepository {
    constructor() {
        // a loaded row carries every column: a realm-bound row always has a realm
        super({
            defaults: { realmId: randomUUID() },
            scopeProperties: ['realmId'],
        });
    }

    async findOne(id: string, _query?: IQuery, options?: EntityRepositoryLookupOptions): Promise<User | null> {
        return this.findOneByIdOrName(id, options);
    }

    async findOneByWithEmail(where: Record<string, any>): Promise<User | null> {
        return this.findOneBy(where);
    }

    async findOneWithPassword(where: Record<string, any>): Promise<User | null> {
        return this.findOneBy(where);
    }

    async getBoundRoles(_entity: string | User): Promise<Role[]> {
        return [];
    }

    async getBoundPermissions(_entity: string | User): Promise<Grant[]> {
        return [];
    }

    revocations: SessionRevocation[] = [];

    async recordSessionRevocation(owner: SessionOwner, keptSessionId?: string): Promise<SessionRevocation> {
        const revocation = buildFakeSessionRevocation(owner, keptSessionId);

        this.revocations.push(revocation);

        return revocation;
    }

    transactionCalls = 0;

    /**
     * Runs as the transaction opens, before the callback's locked read: a
     * spec commits a concurrent write here.
     */
    beforeTransaction: (() => Promise<void> | void) | undefined;

    transactionOptions: EntityRepositoryTransactionOptions | undefined;

    override async transaction<R>(
        fn: (repository: this) => Promise<R>,
        options?: EntityRepositoryTransactionOptions,
    ): Promise<R> {
        this.transactionOptions = options;
        this.transactionCalls += 1;

        await this.beforeTransaction?.();

        return super.transaction(fn, options);
    }
}
