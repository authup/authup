/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Client, Role } from '@authup/core-kit';
import type { IQuery } from '@rapiq/core';
import type { Grant } from '@authup/access';
import { MemoryEntityRepository } from '@repoly/memory';
import type { EntityRepositoryLookupOptions, EntityRepositoryTransactionOptions } from 'repoly';
import type { IClientRepository } from '../../../../../src/core/entities/client/types.ts';
import type { SessionOwner, SessionRevocation } from '../../../../../src/core/authentication/session/types.ts';
import { buildFakeSessionRevocation } from '../../helpers/fake-session-manager.ts';

export class FakeClientRepository extends MemoryEntityRepository<Client> implements IClientRepository {
    constructor() {
        // a loaded row carries every column: a realm-bound row always has a realm
        super({
            defaults: { realmId: randomUUID() },
            scopeProperties: ['realmId'],
        });
    }

    async findOne(id: string, _query?: IQuery, options?: EntityRepositoryLookupOptions): Promise<Client | null> {
        return this.findOneByIdOrName(id, options);
    }

    async findOneWithSecret(where: Record<string, any>): Promise<Client | null> {
        return this.findOneBy(where);
    }

    async getBoundRoles(_entity: string | Client): Promise<Role[]> {
        return [];
    }

    async getBoundPermissions(_entity: string | Client): Promise<Grant[]> {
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
