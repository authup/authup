/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ApiTokenRecord } from '../types.ts';

/**
 * A record is answered as it was inserted. `isOwned` is a boolean: a storage that
 * keeps 0 and 1 maps them. `createdBy` is data, not a relation: nothing may null
 * a part of it. A token without either is refused.
 */
/**
 * Where an app keeps its tokens. `describeApiTokenRepositoryContract` of
 * `@authup/server-test-kit` is the suite an implementation passes. An error a
 * read by hash raises must not carry the hash into a log.
 */
export interface IApiTokenRepository {
    /** Every token, expired ones included, the oldest first. */
    findMany(): Promise<ApiTokenRecord[]>;

    findOneById(id: string): Promise<ApiTokenRecord | undefined>;

    findOneByHash(hash: string): Promise<ApiTokenRecord | undefined>;

    /** Rejects with an `EntityConflictError` when the hash is taken. */
    insert(record: ApiTokenRecord): Promise<void>;

    /** Whether the token was there. */
    remove(id: string): Promise<boolean>;

    /** Sets only this one member; a token removed meanwhile stays removed. */
    setLastUsedAt(id: string, lastUsedAt: number): Promise<void>;
}
