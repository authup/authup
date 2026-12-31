/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    ActorContext,
    ActorIdentity,
    AuthorizationSnapshot,
    Grant,
} from '@authup/access';
import type { IEntityRepository } from 'repoly';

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
    isOwned: boolean,
    /** The creator's identity, which never changes; `name` is for people. */
    createdBy: ActorIdentity & { name?: string },
    /** The first instant the token is refused at. Absent, it never expires. */
    expiresAt?: number,
    /** When it was last used, about a minute behind at most. */
    lastUsedAt?: number,
    createdAt: number,
};

/** An optional member a storage answers as null counts as absent. */
export type ApiTokenRecord = ApiToken & {
    /** The SHA-256 of the token's value, in hex. */
    hash: string,
};

/** The credential a request was made with. No policy reads it. */
export type ApiTokenReference = Pick<ApiToken, 'id' | 'name' | 'expiresAt'> & {
    /** Whether the token is one of the app's configuration, not a stored one. */
    isStatic: boolean,
};

export type ApiTokenActor = ActorContext &
    Required<Pick<ActorContext, 'identity' | 'grants'>> &
    { snapshot: AuthorizationSnapshot, token: ApiTokenReference };

export type ApiTokenCreator = {
    identity: ActorIdentity,
    snapshot: AuthorizationSnapshot,
    /**
     * The token the creator is signed in by, null for a login. A stored token
     * creates none, so it must be told and has no default.
     */
    token: ApiTokenReference | null,
    /** What a login is called, for `createdBy`. */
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
     * client. Needs the service's `isOwnerActive`.
     */
    isOwned?: boolean,
};

/**
 * What the service uses of a repoly repository, so a storage repoly has no
 * implementation for needs only these. `hash` should be a unique key.
 */
export interface IApiTokenRepository extends Pick<
    IEntityRepository<ApiTokenRecord>,
    'findManyBy' | 'findOneBy' | 'findOneById' | 'insert' | 'updateById' | 'removeById'
> {}

export type ApiTokenServiceOptions = {
    repository: IApiTokenRepository,
    /** What a value starts with, before an underscore: letters, digits and `-`. */
    prefix: string,
    /** The clock, in epoch milliseconds. Defaults to `Date.now`. */
    now?: () => number,
    /** The names of permissions no token may be given, whoever creates it. */
    undelegable?: string[],
    /**
     * Asked on every verification of a token with an owner; anything but `true`
     * refuses the token. Nothing is cached here. `false` in its place says on
     * purpose that nobody is asked: such a token then works until it expires or
     * is revoked, whatever happens to its owner. Without either, no token with
     * an owner is created or accepted.
     */
    isOwnerActive?: ((owner: ActorIdentity, signal?: AbortSignal) => Promise<boolean> | boolean) | false,
};

export type StaticApiToken = {
    /** The secret, at least 16 characters. */
    value: string,
    /** Names the identity: two values with one name are one identity. */
    name: string,
    grants: Grant[],
    realmId?: string,
    realmName?: string,
};
