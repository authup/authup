/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { IQuery } from '@rapiq/core';
import type { UserAuthenticator, UserAuthenticatorKind } from '@authup/core-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import type {
    IUserAuthenticatorRepository,
    UserAuthenticatorFindManyOptions,
    UserAuthenticatorSecretsFilter,
} from '../../../../../src/core/index.ts';
import type { SessionOwner, SessionRevocation } from '../../../../../src/core/authentication/session/types.ts';
import { buildFakeSessionRevocation } from '../../helpers/fake-session-manager.ts';

export class FakeUserAuthenticatorRepository implements IUserAuthenticatorRepository {
    public removeCalls: UserAuthenticator[] = [];

    public lockCalls: string[] = [];

    /**
     * Runs once, right before the first write is serialized: at the user lock
     * when the caller takes one, else at the first save or remove. Models a
     * concurrent request committing its own factor change in that instant.
     */
    public beforeWrite?: () => Promise<void> | void;

    protected async runBeforeWrite(): Promise<void> {
        const hook = this.beforeWrite;

        if (!hook) {
            return;
        }

        this.beforeWrite = undefined;
        await hook();
    }

    revocations: SessionRevocation[] = [];

    async recordSessionRevocation(owner: SessionOwner, keptSessionId?: string): Promise<SessionRevocation> {
        const revocation = buildFakeSessionRevocation(owner, keptSessionId);

        this.revocations.push(revocation);

        return revocation;
    }

    async withUserLock<R>(userId: string, fn: (repository: IUserAuthenticatorRepository) => Promise<R>): Promise<R> {
        this.lockCalls.push(userId);

        await this.runBeforeWrite();

        return fn(this);
    }

    private entities = new Map<string, UserAuthenticator>();

    seed(input: Partial<UserAuthenticator>): UserAuthenticator {
        const entity = {
            id: input.id || randomUUID(),
            name: null,
            secret: null,
            parameters: null,
            codes: null,
            confirmed: false,
            lastUsedAt: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            ...input,
        } as UserAuthenticator;

        this.entities.set(entity.id, entity);

        return entity;
    }

    getAll(): UserAuthenticator[] {
        return this.entities.values().toArray();
    }

    create(data: Partial<UserAuthenticator>): UserAuthenticator {
        return {
            confirmed: false,
            name: null,
            secret: null,
            parameters: null,
            codes: null,
            lastUsedAt: null,
            ...data,
        } as UserAuthenticator;
    }

    async save(entity: UserAuthenticator): Promise<UserAuthenticator> {
        await this.runBeforeWrite();

        // mirror TypeORM: only provided properties are written — a row
        // loaded without its select:false columns must not clobber them.
        const existing = entity.id ? this.entities.get(entity.id) : undefined;

        if (existing) {
            const merged = { ...existing, ...entity } as UserAuthenticator;

            this.entities.set(merged.id, merged);

            return merged;
        }

        return this.seed(entity);
    }

    async remove(entity: UserAuthenticator): Promise<void> {
        await this.runBeforeWrite();

        this.removeCalls.push(entity);
        this.entities.delete(entity.id);
    }

    async removeAllByUser(userId: string, kind: `${UserAuthenticatorKind}`): Promise<void> {
        for (const entity of this.entities.values()) {
            if (entity.userId === userId && entity.kind === kind) {
                this.entities.delete(entity.id);
            }
        }
    }

    protected sanitize(entity: UserAuthenticator): UserAuthenticator {
        // mirror the adapter's select:false semantics — plain reads never
        // carry the secret material (the columns are ABSENT, not null,
        // so a later save() leaves them untouched).
        const output : Partial<UserAuthenticator> = { ...entity };

        delete output.secret;
        delete output.codes;

        return output as UserAuthenticator;
    }

    async findOneById(id: string): Promise<UserAuthenticator | null> {
        const entity = this.entities.get(id);

        return entity ? this.sanitize(entity) : null;
    }

    async findOneWithSecretsById(id: string): Promise<UserAuthenticator | null> {
        const entity = this.entities.get(id);

        return entity ? { ...entity } : null;
    }

    async findAllByUser(userId: string): Promise<UserAuthenticator[]> {
        return this.getAll()
            .filter((entity) => entity.userId === userId)
            .map((entity) => this.sanitize(entity));
    }

    async findAllWithSecretsByUser(
        userId: string,
        filter: UserAuthenticatorSecretsFilter = {},
    ): Promise<UserAuthenticator[]> {
        return this.getAll().filter((entity) => {
            if (entity.userId !== userId) {
                return false;
            }

            if (filter.kind && entity.kind !== filter.kind) {
                return false;
            }

            if (typeof filter.confirmed !== 'undefined' && entity.confirmed !== filter.confirmed) {
                return false;
            }

            return true;
        }).map((entity) => ({ ...entity }));
    }

    async hasConfirmedByUser(userId: string): Promise<boolean> {
        return this.getAll().some((entity) => entity.userId === userId && entity.confirmed);
    }

    async findMany(
        query: IQuery,
        options: UserAuthenticatorFindManyOptions = {},
    ): Promise<EntityRepositoryFindManyResult<UserAuthenticator>> {
        let data = this.getAll();

        if (options.owner) {
            data = data.filter((entity) => entity.userId === options.owner!.userId);
        }

        data = data.map((entity) => this.sanitize(entity));

        return {
            data,
            meta: {
                total: data.length,
                limit: 50,
                offset: 0,
            },
        };
    }
}
