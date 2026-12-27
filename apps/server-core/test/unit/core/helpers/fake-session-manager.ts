/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Session } from '@authup/core-kit';
import type { ISessionManager, SessionOwner, SessionRevocation } from '../../../../src/core/authentication/session/types.ts';

export function buildFakeSessionRevocation(owner: SessionOwner, keptSessionId?: string): SessionRevocation {
    return {
        id: randomUUID(),
        sub: owner.sub,
        subKind: owner.subKind,
        keptSessionId: keptSessionId ?? null,
        failedSessionIds: null,
        createdAt: new Date().toISOString(),
    };
}

export class FakeSessionManager implements ISessionManager {
    public createCalls: Partial<Session>[] = [];

    public pingCalls: Session[] = [];

    public refreshCalls: Session[] = [];

    public markMfaVerifiedCalls: Session[] = [];

    public verifyCalls: Session[] = [];

    public findOneByIdCalls: string[] = [];

    public revokeCalls: string[] = [];

    public revokeByOwnerCalls: {
        sub: string,
        subKind: string,
        exceptId?: string
    }[] = [];

    public retryRevocationsCalls = 0;

    /**
     * Session ids revokeByOwner reports as not revoked.
     */
    public revokeByOwnerFailures: string[] = [];

    /**
     * Set to make `verify` reject, i.e. model an expired or already-swept
     * session. The real manager throws (and drops the row) there.
     */
    public verifyError?: Error;

    private sessions = new Map<string, Session>();

    async create(session: Partial<Session>): Promise<Session> {
        this.createCalls.push(session);

        const id = (session.id as string) || randomUUID();
        const created = { id, ...session } as Session;

        this.sessions.set(id, created);

        return created;
    }

    async ping(session: Session): Promise<Session> {
        this.pingCalls.push(session);

        return session;
    }

    async refresh(session: Session): Promise<Session> {
        this.refreshCalls.push(session);

        return session;
    }

    async markMfaVerified(session: Session): Promise<Session> {
        this.markMfaVerifiedCalls.push(session);
        session.mfaAt = new Date().toISOString();
        this.sessions.set(session.id, session);

        return session;
    }

    async verify(session: Session): Promise<void> {
        this.verifyCalls.push(session);

        if (this.verifyError) {
            throw this.verifyError;
        }
    }

    async findOneById(id: string): Promise<Session | null> {
        this.findOneByIdCalls.push(id);

        return this.sessions.get(id) ?? null;
    }

    async revoke(id: string): Promise<void> {
        this.revokeCalls.push(id);
        this.sessions.delete(id);
    }

    async revokeMany(ids: string[]): Promise<string[]> {
        for (const id of ids) {
            await this.revoke(id);
        }

        return [];
    }

    async revokeByOwner(owner: { sub: string, subKind: string }, exceptId?: string): Promise<string[]> {
        this.revokeByOwnerCalls.push({ ...owner, exceptId });

        for (const session of [...this.sessions.values()]) {
            if (session.sub === owner.sub && session.subKind === owner.subKind && session.id !== exceptId) {
                await this.revoke(session.id);
            }
        }

        return [...this.revokeByOwnerFailures];
    }

    async completeRevocation(revocation: SessionRevocation): Promise<void> {
        await this.revokeByOwner(
            { sub: revocation.sub, subKind: revocation.subKind },
            revocation.keptSessionId ?? undefined,
        );
    }

    async retryRevocations(): Promise<void> {
        this.retryRevocationsCalls += 1;
    }
}
