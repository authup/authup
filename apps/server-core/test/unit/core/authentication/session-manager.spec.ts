/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Client, Realm, Session } from '@authup/core-kit';
import { IdentityType } from '@authup/core-kit';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { SessionManager } from '../../../../src/core/authentication/session/module.ts';
import type { ISessionRevocationRepository, ISessionRevokeNotifier, SessionRevocation } from '../../../../src/core/authentication/session/types.ts';
import { FakeSessionRepository } from '../entities/session/fake-repository.ts';

const TIMESTAMP = '2026-01-01T00:00:00.000Z';

const realm: Realm = {
    id: randomUUID(),
    name: 'tenant',
    displayName: null,
    description: null,
    builtIn: false,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
};

function createClient(): Client {
    const id = randomUUID();

    return {
        id,
        active: true,
        builtIn: false,
        authMethod: 'none',
        tokenBindingMethod: 'none',
        name: `app-${id}`,
        displayName: null,
        description: null,
        secret: null,
        secretHashed: false,
        secretEncrypted: false,
        redirectUri: 'https://app.example.com/**',
        postLogoutRedirectUri: null,
        backchannelLogoutUri: 'https://app.example.com/backchannel-logout',
        grantTypes: null,
        baseUrl: null,
        accessPolicyId: null,
        accessPolicy: null,
        createdAt: TIMESTAMP,
        updatedAt: TIMESTAMP,
        realmId: realm.id,
        realm,
        pathId: null,
        path: null,
    };
}

/**
 * Records, for every call, how many rows the repository had removed by then:
 * the ordering (audience read before the row goes, delivery after) is the
 * property under test, and a call-count alone cannot show it.
 */
class RecordingNotifier implements ISessionRevokeNotifier {
    public resolveCalls: { sessionId: string, removed: number }[] = [];

    public notifyCalls: {
        sessionId: string,
        clients: Client[],
        removed: number
    }[] = [];

    constructor(
        private repository: FakeSessionRepository,
        private clients: Client[],
    ) {}

    async resolve(session: Session): Promise<Client[]> {
        this.resolveCalls.push({ sessionId: session.id, removed: this.repository.removeCalls.length });

        return this.clients;
    }

    async notify(session: Session, clients: Client[]): Promise<void> {
        this.notifyCalls.push({
            sessionId: session.id,
            clients,
            removed: this.repository.removeCalls.length,
        });
    }
}

describe('SessionManager', () => {
    let repository: FakeSessionRepository;

    const seedSession = (overrides: Partial<Session> = {}) => repository.seed({
        sub: randomUUID(),
        subKind: IdentityType.USER,
        realmId: realm.id,
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        ...overrides,
    });

    const buildManager = (notifier?: ISessionRevokeNotifier) => new SessionManager({
        repository,
        options: { maxAge: 3_600 },
        revokeNotifier: notifier,
    });

    beforeEach(() => {
        repository = new FakeSessionRepository();
    });

    describe('revoke', () => {
        it('resolves the audience before the row is removed and delivers after', async () => {
            const session = seedSession();
            const clients = [createClient(), createClient()];
            const notifier = new RecordingNotifier(repository, clients);

            await buildManager(notifier).revoke(session.id);

            expect(notifier.resolveCalls).toEqual([{ sessionId: session.id, removed: 0 }]);
            expect(repository.removeCalls.map((row) => row.id)).toEqual([session.id]);
            expect(notifier.notifyCalls).toEqual([{
                sessionId: session.id,
                clients,
                removed: 1,
            }]);
            // the repository unsets the id on what it removed (TypeORM does);
            // the manager hands it a copy so the delivery still carries `sid`
            expect(notifier.notifyCalls[0]!.sessionId).toBeDefined();
            expect(notifier.notifyCalls[0]!.sessionId).toEqual(session.id);
            expect(await repository.findOneById(session.id)).toBeNull();
        });

        it('skips the delivery when no client is to be notified', async () => {
            const session = seedSession();
            const notifier = new RecordingNotifier(repository, []);

            await buildManager(notifier).revoke(session.id);

            expect(notifier.resolveCalls).toHaveLength(1);
            expect(repository.removeCalls.map((row) => row.id)).toEqual([session.id]);
            expect(notifier.notifyCalls).toHaveLength(0);
        });

        it('does nothing for an unknown id', async () => {
            seedSession();

            const notifier = new RecordingNotifier(repository, [createClient()]);

            await buildManager(notifier).revoke(randomUUID());

            expect(notifier.resolveCalls).toHaveLength(0);
            expect(repository.removeCalls).toHaveLength(0);
            expect(notifier.notifyCalls).toHaveLength(0);
        });

        it('removes the session without a notifier', async () => {
            const session = seedSession();

            await buildManager().revoke(session.id);

            expect(repository.removeCalls.map((row) => row.id)).toEqual([session.id]);
            expect(await repository.findOneById(session.id)).toBeNull();
        });
    });

    describe('revokeByOwner', () => {
        it('revokes every session of the owner but the kept one, in bounded batches', async () => {
            const sub = randomUUID();
            const sessions = Array.from({ length: 12 }, () => seedSession({ sub }));
            const other = seedSession();

            let inFlight = 0;
            let peak = 0;
            const notifier : ISessionRevokeNotifier = {
                resolve: async () => [createClient()],
                notify: async () => {
                    inFlight++;
                    peak = Math.max(peak, inFlight);
                    await new Promise((resolve) => {
                        setTimeout(resolve, 5);
                    });
                    inFlight--;
                },
            };

            await buildManager(notifier).revokeByOwner({ sub, subKind: IdentityType.USER }, sessions[0].id);

            expect(repository.removeCalls.map((row) => row.id).sort())
                .toEqual(sessions.slice(1).map((row) => row.id).sort());
            expect(await repository.findOneById(other.id)).not.toBeNull();
            expect(peak).toBeGreaterThan(1);
            expect(peak).toBeLessThanOrEqual(5);
        });

        it('removes a session whose audience cannot be read', async () => {
            const sub = randomUUID();
            const sessions = Array.from({ length: 3 }, () => seedSession({ sub }));

            const notifier : ISessionRevokeNotifier = {
                resolve: async (session) => {
                    if (session.id === sessions[0].id) {
                        throw new Error('unavailable');
                    }

                    return [];
                },
                notify: async () => undefined,
            };

            const failed = await buildManager(notifier).revokeByOwner({ sub, subKind: IdentityType.USER });

            expect(failed).toEqual([]);
            expect(repository.removeCalls.map((row) => row.id).sort())
                .toEqual(sessions.map((row) => row.id).sort());
        });

        it('reports the sessions it could not remove', async () => {
            const sub = randomUUID();
            const sessions = Array.from({ length: 3 }, () => seedSession({ sub }));

            const remove = repository.remove.bind(repository);

            repository.remove = async (session: Session) => {
                if (session.id === sessions[0].id) {
                    throw new Error('unavailable');
                }

                return remove(session);
            };

            const failed = await buildManager().revokeMany(sessions.map((row) => row.id));

            expect(failed).toEqual([sessions[0].id]);
            expect(await repository.findOneById(sessions[1].id)).toBeNull();
            expect(await repository.findOneById(sessions[2].id)).toBeNull();
        });
    });

    describe('a recorded revocation', () => {
        const owner = { sub: randomUUID(), subKind: IdentityType.USER };
        const before = '2026-01-01T00:00:00.000Z';
        const recordedAt = '2026-01-01T00:00:10.000Z';
        const after = '2026-01-01T00:00:20.000Z';

        let pending: SessionRevocation[];

        const buildRevoker = () => {
            const revocationRepository: ISessionRevocationRepository = {
                findAll: async () => [...pending],
                updateFailedSessionIds: async (id, failedSessionIds) => {
                    pending = pending.map((row) => (row.id === id ? { ...row, failedSessionIds } : row));
                },
                removeById: async (id) => {
                    pending = pending.filter((row) => row.id !== id);
                },
            };

            return new SessionManager({
                repository,
                revocationRepository,
                options: { maxAge: 3_600 },
            });
        };

        const record = (keptSessionId: string | null = null) => {
            const revocation = {
                ...owner,
                id: randomUUID(),
                keptSessionId,
                failedSessionIds: null,
                createdAt: recordedAt,
            };

            pending.push(revocation);

            return revocation;
        };

        const failRemovalOf = (id: string) => {
            const remove = repository.remove.bind(repository);

            repository.remove = async (session: Session) => {
                if (session.id === id) {
                    throw new Error('unavailable');
                }

                return remove(session);
            };

            return () => {
                repository.remove = remove;
            };
        };

        beforeEach(() => {
            pending = [];
        });

        it('ends every session but the kept one and is cleared', async () => {
            const kept = seedSession({ ...owner, createdAt: before });
            const old = seedSession({ ...owner, createdAt: before });
            // opened while the write was not committed yet
            const late = seedSession({ ...owner, createdAt: after });

            await buildRevoker().completeRevocation(record(kept.id));

            expect(await repository.findOneById(kept.id)).not.toBeNull();
            expect(await repository.findOneById(old.id)).toBeNull();
            expect(await repository.findOneById(late.id)).toBeNull();
            expect(pending).toEqual([]);
        });

        it('stays recorded while a session is left, and the retry ends it', async () => {
            const kept = seedSession({ ...owner, createdAt: before });
            const stuck = seedSession({ ...owner, createdAt: before });
            const manager = buildRevoker();
            const restore = failRemovalOf(stuck.id);
            const revocation = record(kept.id);

            await manager.completeRevocation(revocation);
            await manager.retryRevocations();

            expect(pending).toEqual([{ ...revocation, failedSessionIds: [stuck.id] }]);

            restore();

            // signed in with the new password in the meantime
            const fresh = seedSession({ ...owner, createdAt: after });

            await manager.retryRevocations();

            expect(await repository.findOneById(stuck.id)).toBeNull();
            expect(await repository.findOneById(kept.id)).not.toBeNull();
            expect(await repository.findOneById(fresh.id)).not.toBeNull();
            expect(pending).toEqual([]);
        });

        it('retries a session it failed to end, also one newer than the record', async () => {
            // opened while the write was not committed yet
            const late = seedSession({ ...owner, createdAt: after });
            const manager = buildRevoker();
            const restore = failRemovalOf(late.id);

            await manager.completeRevocation(record());

            restore();

            const fresh = seedSession({ ...owner, createdAt: after });

            await manager.retryRevocations();

            expect(await repository.findOneById(late.id)).toBeNull();
            expect(await repository.findOneById(fresh.id)).not.toBeNull();
            expect(pending).toEqual([]);
        });

        it('stays recorded, and raises nothing, when the sessions cannot be read', async () => {
            const session = seedSession({ ...owner, createdAt: before });
            const manager = buildRevoker();
            const findAllByOwner = repository.findAllByOwner.bind(repository);
            const revocation = record();

            repository.findAllByOwner = async () => {
                throw new Error('unavailable');
            };

            await manager.completeRevocation(revocation);

            expect(pending).toEqual([revocation]);

            repository.findAllByOwner = findAllByOwner;

            await manager.retryRevocations();

            expect(await repository.findOneById(session.id)).toBeNull();
            expect(pending).toEqual([]);
        });
    });

    describe('verify', () => {
        it('drops an expired session without a delivery', async () => {
            const session = seedSession({ expiresAt: new Date(Date.now() - 1_000).toISOString() });
            // verify() hands the row itself to remove, which unsets its id
            const { id } = session;
            const notifier = new RecordingNotifier(repository, [createClient()]);

            await expect(buildManager(notifier).verify(session)).rejects.toThrow();

            expect(repository.removeCalls.map((row) => row.id)).toEqual([id]);
            expect(notifier.resolveCalls).toHaveLength(0);
            expect(notifier.notifyCalls).toHaveLength(0);
        });

        it('keeps a live session', async () => {
            const session = seedSession();
            const notifier = new RecordingNotifier(repository, [createClient()]);

            await buildManager(notifier).verify(session);

            expect(repository.removeCalls).toHaveLength(0);
        });
    });
});
