/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ActorIdentity, AuthorizationSnapshot, Grant } from '@authup/access';
import type { IQuery, QueryBuildInput } from '@rapiq/core';
import type { EntityRepositoryFindManyResult, IEntityRepository } from 'repoly';
import type { ApiTokenReference, IApiTokenVerifier } from '../actor/index.ts';
import type { IClock } from '../clock/index.ts';

/** An optional member a storage answers as null counts as absent. */
export type ApiToken = {
    /** A uuid v7. */
    id: string,
    /** What the token is called, for people. Several may share a name. */
    name: string,
    grants: Grant[],
    /**
     * Whether the token acts as its creator, an authup user or client. If not,
     * it is an identity of its own, in the creator's realm.
     */
    actsAsCreator: boolean,
    /** The identity of the creator, which never changes. */
    creatorType: string,
    creatorId: string,
    creatorRealmId?: string,
    creatorRealmName?: string,
    creatorClientId?: string,
    /** What the creator was called, for people. */
    creatorName?: string,
    /** The first instant the token is refused at. Absent, it never expires. */
    expiresAt?: number,
    /** When it was last used, about a minute behind at most. */
    lastUsedAt?: number,
    createdAt: number,

    /** The SHA-256 of the token's value, in hex. Stored, never answered. */
    hash?: string,
};

export type ApiTokenCreator = {
    identity: ActorIdentity,
    snapshot: AuthorizationSnapshot,
    /**
     * The token the creator is signed in by, null for a login. A stored token
     * creates none, so it must be told and has no default.
     */
    token: ApiTokenReference | null,
    /** What a login is called, for `creatorName`. */
    name?: string,
};

export type ApiTokenCreateInput = {
    name: string,
    /**
     * What the token may do: each grant must carry every restriction of a grant
     * the creator holds. Without a `realmScope` it reaches its own realm only.
     */
    grants: Grant[],
    expiresAt?: number,
    /**
     * Whether the token acts as its creator, who must be an authup user or
     * client. Needs the service's `resolveCreatorSnapshot`.
     */
    actsAsCreator?: boolean,
};

/** The storage of the tokens. `hash` should be a unique key. */
export interface IApiTokenRepository extends IEntityRepository<ApiToken> {

}

/** What the creator holds now; nothing for one that is not active any more. */
export type ApiTokenCreatorSnapshotResolver = (
    creator: ActorIdentity,
    signal?: AbortSignal,
) => Promise<AuthorizationSnapshot | null | undefined> | AuthorizationSnapshot | null | undefined;

export type ApiTokenServiceOptions = {
    repository: IApiTokenRepository,
    /** What a value starts with, before an underscore: letters, digits and `-`. */
    prefix: string,
    /** The source of time. Defaults to the system clock. */
    clock?: IClock,
    /**
     * Asked on every verification of a token acting as its creator, which then
     * has only those of its grants the creator could still pass on. Nothing is
     * cached here. `'unchecked'` says on purpose that nobody is asked: such a
     * token keeps its grants until it expires or is revoked, whatever happens
     * to its creator. Without either, no such token is created or accepted.
     */
    resolveCreatorSnapshot?: ApiTokenCreatorSnapshotResolver | 'unchecked',
    /** Told of a failed write of `lastUsedAt`, which no caller waits for. */
    onError?: (error: unknown) => void,
};

export interface IApiTokenService extends IApiTokenVerifier {
    getDelegableGrants(
        creator: ApiTokenCreator,
        options?: Pick<ApiTokenCreateInput, 'actsAsCreator'>
    ) : Promise<Grant[]>;

    create(
        input: ApiTokenCreateInput,
        creator: ApiTokenCreator
    ) : Promise<{ token: ApiToken, value: string }>;

    getMany(query?: IQuery | QueryBuildInput<ApiToken>) : Promise<EntityRepositoryFindManyResult<ApiToken>>;

    getOne(id: string) : Promise<ApiToken | undefined>;

    revoke(id: string) : Promise<boolean>;
}
