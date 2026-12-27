/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client, Session } from '@authup/core-kit';
import type { IQuery } from '@rapiq/core';
import type { Logger } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';

export type SessionOwner = {
    sub: string,
    subKind: string,
};

/**
 * A revocation of every session of a subject, stored until it is complete.
 * It covers the sessions that existed when it was recorded, so one opened
 * afterwards is left alone.
 */
export type SessionRevocation = SessionOwner & {
    id: string,
    /**
     * The session that is kept (the one the subject caused it from).
     */
    keptSessionId: string | null,
    /**
     * The sessions an earlier attempt could not end. They are retried whatever
     * their age, and after their row is gone: a cached copy may be left.
     */
    failedSessionIds: string[] | null,
    createdAt: string,
};

/**
 * A repository whose writes can end the sessions of a subject.
 */
export interface ISessionRevocationRecorder {
    /**
     * Record that the sessions of the subject have to end. Called in the
     * transaction of the write that causes it, so neither is stored without
     * the other; `ISessionManager.completeRevocation` runs after it.
     */
    recordSessionRevocation(owner: SessionOwner, keptSessionId?: string): Promise<SessionRevocation>;
}

export interface ISessionRevocationRepository {
    /**
     * Every pending revocation, the oldest first.
     */
    findAll(): Promise<SessionRevocation[]>;

    updateFailedSessionIds(id: string, failedSessionIds: string[]): Promise<void>;

    removeById(id: string): Promise<void>;
}

/**
 * Filter keys a session query (list + bulk revoke) may target. Shared by the
 * repository's rapiq `filters.allowed` and the service's "is this a targeted
 * bulk revoke?" discriminator, so the two can never drift.
 */
export const SESSION_FILTER_KEYS = [
    'id',
    'sub',
    'subKind',
    'userId',
    'clientId',
    'realmId',
] as const;

export type SessionUpdatePatch = Partial<Pick<Session, 'expiresAt' | 'refreshedAt' | 'seenAt' | 'mfaAt'>>;

export type SessionFindManyOptions = {
    /**
     * Force the result to a single subject (self-service). Applied as a
     * mandatory WHERE that a rapiq query filter cannot override.
     */
    owner?: SessionOwner,
};

export type SessionDeleteExpiredOptions = {
    /**
     * Rows removed per statement. Defaults to
     * SESSION_EXPIRY_SWEEP_BATCH_SIZE, which anything that is not a positive
     * safe integer also falls back to.
     */
    batchSize?: number,
};

export interface ISessionRepository {
    findOneById(id: string): Promise<Session | null> | null;

    /**
     * Resolve a session by the opaque credential a console browser presents
     * (plan 088). The ONLY read that touches the `select: false` `secret`
     * column, and it does so in the WHERE clause: the returned session carries
     * no secret, like every other read.
     *
     * Never cached: the id-keyed session cache cannot answer it, and a
     * multi-day credential must resolve against the row rather than against a
     * blob a replica may never have seen.
     */
    findOneBySecret(secret: string): Promise<Session | null>;

    /**
     * Write or clear the opaque credential on one session row.
     *
     * A dedicated write rather than a `save()` of the whole session: `save()`
     * round-trips every column, so a session read back without its
     * `select: false` secret would silently clear it, and one read back with
     * only an id would evict the cached row.
     */
    updateSecret(id: string, secret: string | null): Promise<void>;

    findMany(query: IQuery, options?: SessionFindManyOptions): Promise<EntityRepositoryFindManyResult<Session>>;

    findAllByOwner(owner: SessionOwner): Promise<Session[]>;

    /**
     * Load EVERY session matching a rapiq query filter — **unbounded** (no
     * pagination cap), because a bulk revoke must reach every match. Used by
     * the admin "force-logout" path; per-session authorization is enforced by
     * the caller (`SessionService`).
     */
    findAllByQuery(query: IQuery): Promise<Session[]>;

    /**
     * Create a session.
     */
    save(session: Partial<Session>): Promise<Session>;

    /**
     * Move the sliding columns of an existing session, and nothing else: a
     * concurrent write to another of them (a second factor stamped, an
     * expiry slid) is kept. A session revoked in the meantime is never
     * brought back. The patch is applied to `session` as well, which is
     * returned.
     *
     * @throws JWTError when the session no longer exists
     */
    update(session: Session, patch: SessionUpdatePatch): Promise<Session>;

    removeById(id: string): Promise<void>;

    remove(session: Session) : Promise<void>;

    /**
     * Expiry sweep: delete every session whose `expiresAt` is before the given
     * timestamp. Returns the number of removed rows. Removal is batched (see
     * SESSION_EXPIRY_SWEEP_BATCH_SIZE).
     *
     * @param before iso timestamp
     * @param options
     */
    deleteExpired(before: string, options?: SessionDeleteExpiredOptions): Promise<number>;
}

export type SessionManagerOptions = {
    /**
     * Max age in seconds (sec).
     */
    maxAge: number
};

/**
 * Tells the clients that rode a session that it was revoked. The OAuth2
 * implementation pushes an OIDC back-channel logout token; the manager only
 * knows the two steps and their order.
 */
export interface ISessionRevokeNotifier {
    /**
     * The clients to notify once the session is gone. Runs BEFORE the row is
     * removed, because what the audience derives from (the session's token
     * rows) cascade-deletes with it.
     *
     * @param session
     */
    resolve(session: Session): Promise<Client[]>;

    /**
     * Notify the resolved clients. Best effort: a refusing or unreachable
     * client is logged and never fails the revoke.
     *
     * @param session
     * @param clients
     */
    notify(session: Session, clients: Client[]): Promise<void>;
}

export type SessionManagerContext = {
    options: SessionManagerOptions,
    repository: ISessionRepository,
    /**
     * Where the pending revocations are read and cleared.
     */
    revocationRepository?: ISessionRevocationRepository,
    /**
     * Notified on every revoke (plan 064: the OAuth2 back-channel logout).
     * Optional so a fake-backed spec constructs the manager without one.
     */
    revokeNotifier?: ISessionRevokeNotifier,
    /**
     * Where a bulk revoke reports a session it could not revoke.
     */
    logger?: Logger,
};

export interface ISessionManager {
    /**
     * Create new session.
     *
     * @param session
     */
    create(session: Partial<Session>): Promise<Session>;

    /**
     * Updates seenAt with current time.
     *
     * @param session
     */
    ping(session: Session) : Promise<Session>;

    /**
     * Updates refreshedAt, seenAt with current time.
     *
     * @param session
     */
    refresh(session: Session) : Promise<Session>;

    /**
     * Stamp a successful second-factor challenge (mfaAt) onto the session.
     *
     * @param session
     */
    markMfaVerified(session: Session) : Promise<Session>;

    /**
     * Check if session exists and is valid.
     *
     * @throws JWTError
     * @param session
     */
    verify(session: Session): Promise<void>;

    /**
     * Find session by id.
     *
     * @param id
     */
    findOneById(id: string): Promise<Session | null>;

    /**
     * Revoke (delete) a session by id, forcing re-authentication. Idempotent —
     * a no-op when the session does not exist.
     *
     * The ONE chokepoint every session end goes through, because it is where
     * the back-channel logout is pushed: a caller deleting the row on the
     * repository directly ends the session without telling any client.
     *
     * @param id
     */
    revoke(id: string): Promise<void>;

    /**
     * Revoke every session of one subject, optionally keeping one (the
     * caller's own), through `revokeMany`. Sessions that could not be
     * revoked are logged at error level and returned.
     *
     * @param owner
     * @param exceptId
     */
    revokeByOwner(owner: SessionOwner, exceptId?: string): Promise<string[]>;

    /**
     * Carry out a recorded revocation once its write committed, and clear it.
     * Never fails: what is left is logged and retried by `retryRevocations`.
     *
     * @param revocation
     */
    completeRevocation(revocation: SessionRevocation): Promise<void>;

    /**
     * Carry out the revocations that did not complete, each for the sessions
     * that existed when it was recorded and those an earlier attempt failed on.
     */
    retryRevocations(): Promise<void>;

    /**
     * Revoke sessions in bounded batches (SESSION_REVOKE_CONCURRENCY), each
     * through `revoke`. A session that fails is logged and the rest are
     * still revoked; the call itself does not fail, since its caller has
     * usually committed the write that asked for the revoke, and it answers
     * the ids it could not revoke.
     *
     * @param ids
     */
    revokeMany(ids: string[]): Promise<string[]>;
}
