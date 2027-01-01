/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ActorIdentity, Grant } from '@authup/access';
import type { IQuery, QueryBuildInput } from '@rapiq/core';
import type { EntityRepositoryFindManyResult, IEntityRepository } from 'repoly';
import type { IClock } from '../clock/index.ts';

/** An optional member a storage answers as null counts as absent. */
export type ApiToken = {
    /** A uuid v7. */
    id: string,
    /** What the token is called, for people. Several may share a name. */
    name: string,
    grants: Grant[],
    /**
     * Whether the token acts as its owner, an authup user or client. If not,
     * it is an identity of its own, in the owner's realm.
     */
    actsAsOwner: boolean,
    /** The identity the token belongs to, which never changes. All absent for a token of nobody. */
    ownerType?: string,
    ownerId?: string,
    ownerRealmId?: string,
    ownerRealmName?: string,
    ownerClientId?: string,
    /** What the owner was called, for people. */
    ownerName?: string,
    /** The first instant the token is refused at. Absent, it never expires. */
    expiresAt?: number,
    /** When it was last used, about a minute behind at most. */
    lastUsedAt?: number,
    createdAt: number,

    /** The SHA-256 of the token's value, in hex. Stored, never answered. */
    hash?: string,
};

export type ApiTokenOwner = ActorIdentity & {
    /** What the owner is called, for `ownerName`. */
    name?: string,
    /**
     * What the owner holds, which limits the token. Null says on purpose that
     * nothing does: the app vouches for the grants of the token.
     */
    grants: Grant[] | null,
};

/** Everything here decides what the token may do: never pass the body of a request as it is. */
export type ApiTokenCreateInput = {
    name: string,
    /**
     * What the token may do: each grant must carry every restriction of a grant
     * the owner holds. Without a `realmScope` it reaches its own realm only.
     */
    grants: Grant[],
    /**
     * Whom the token belongs to. Null for a token of nobody, which the app
     * itself creates: it has no realm, and its grants are taken as given.
     */
    owner: ApiTokenOwner | null,
    /**
     * Whether the token acts as its owner, who must be an authup user or
     * client. Needs the service's `resolveOwnerGrants`.
     */
    actsAsOwner?: boolean,
    expiresAt?: number,
};

/** The storage of the tokens. `hash` should be a unique key. */
export interface IApiTokenRepository extends IEntityRepository<ApiToken> {

}

/** What the owner holds now; null or undefined for one that is not active any more. */
export type ApiTokenOwnerGrantsResolver = (
    owner: ActorIdentity,
    signal?: AbortSignal,
) => Promise<Grant[] | null | undefined> | Grant[] | null | undefined;

export type ApiTokenServiceOptions = {
    repository: IApiTokenRepository,
    /** What a value starts with, before an underscore: letters, digits and `-`. */
    prefix: string,
    /** The source of time. Defaults to the system clock. */
    clock?: IClock,
    /**
     * The permissions of the app with the policies every holder is bound by, as
     * the `definitions` of an `AuthorizationSnapshot`. A function is asked each
     * time the grants of an owner are read and may answer from a cache. Needed
     * wherever the grants of an owner limit a token.
     */
    definitions?: Grant[] | ((signal?: AbortSignal) => Promise<Grant[]> | Grant[]),
    /**
     * Asked on every verification of a token acting as its owner, which then
     * has only those of its grants the owner could still pass on. Nothing is
     * cached here. `'unchecked'` says on purpose that nobody is asked: such a
     * token keeps its grants until it expires or is revoked, whatever happens
     * to its owner. Without either, no such token is created or accepted.
     */
    resolveOwnerGrants?: ApiTokenOwnerGrantsResolver | 'unchecked',
    /** Told of a failed write of `lastUsedAt`, which no caller waits for. */
    onError?: (error: unknown) => void,
};

export interface IApiTokenService {
    getDelegableGrants(
        owner: ApiTokenOwner & { grants: Grant[] },
        options?: Pick<ApiTokenCreateInput, 'actsAsOwner'>
    ) : Promise<Grant[]>;

    /**
     * Who calls is not known here. The app refuses a caller who may not create a
     * token for that owner, and one signed in by an API token.
     */
    create(input: ApiTokenCreateInput) : Promise<{ token: ApiToken, value: string }>;

    /** The usable token of a value, undefined for one that is another authenticator's. */
    verify(value: string, signal?: AbortSignal) : Promise<ApiToken | undefined>;

    getMany(query?: IQuery | QueryBuildInput<ApiToken>) : Promise<EntityRepositoryFindManyResult<ApiToken>>;

    getOne(id: string) : Promise<ApiToken | undefined>;

    revoke(id: string) : Promise<boolean>;
}
