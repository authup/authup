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
import type { IApiTokenRepository } from './repository/index.ts';

/**
 * A token as an app shows it. Plain JSON data, every time in epoch
 * milliseconds. It keeps the grants it was created with until it expires or is
 * revoked, whatever its creator holds later.
 */
export type ApiToken = {
    /** A uuid v7. */
    id: string,
    /** What the token is called, unique per storage. */
    name: string,
    grants: Grant[],
    /**
     * The authup user or client the token acts as. It never adds a grant and
     * never changes. Absent, the token is an identity of its own.
     */
    owner?: ActorIdentity,
    /** The realm of a token without an owner. */
    realmId?: string,
    realmName?: string,
    /** The first instant the token is refused at. Absent, it never expires. */
    expiresAt?: number,
    /** When it was last used, at most a minute behind. */
    lastUsedAt?: number,
    createdAt: number,
    createdBy: ApiTokenCreatedBy,
};

export type ApiTokenCreatedBy = {
    type: string,
    id: string,
    name?: string,
};

/** A token as a storage keeps it. */
export type ApiTokenRecord = ApiToken & {
    /** The SHA-256 of the token's value, in hex. */
    hash: string,
};

/** Who a new token is. */
export type ApiTokenTarget = Pick<ApiToken, 'realmId' | 'realmName'> & {
    /**
     * Whether the token acts as its creator, who must be signed in as an authup
     * user or client, not by a token. It is then of the creator's realm.
     */
    isOwned?: boolean,
};

/** The credential of a request, for a log or an audit entry. */
export type ApiTokenReference = Pick<ApiToken, 'id' | 'name'>;

/**
 * Who creates a token. An `ApiTokenActor` is one. For a login through authup,
 * `snapshot` is the authorization catalog and the grants of that login reduced
 * by `buildAuthorizationSnapshot` of `@authup/access`: a grant whose definition
 * it lacks cannot be passed on.
 */
export type ApiTokenCreator = {
    identity: ActorIdentity,
    snapshot: AuthorizationSnapshot,
    /** What a login is called, for `createdBy`. */
    name?: string,
    /** The token the creator is signed in by. Never leave it out for one. */
    token?: ApiTokenReference,
    /** When the creator itself expires: no token it creates outlives it. */
    expiresAt?: number,
};

/** What a service receives for a request made with a token. */
export type ApiTokenActor = ActorContext &
    Required<Pick<ActorContext, 'identity' | 'grants'>> &
    Omit<ApiTokenCreator, 'name'> &
    { token: ApiTokenReference };

export type ApiTokenCreateInput = ApiTokenTarget & {
    name: string,
    /**
     * What the token may do: each grant must carry every restriction of a grant
     * the creator holds. Without a `realmScope` it reaches its own realm only.
     */
    grants: Grant[],
    expiresAt?: number,
};

export type ApiTokenCreateResult = {
    token: ApiToken,
    /** The secret the client sends. It is not stored and cannot be read again. */
    value: string,
};

export type ApiTokenServiceOptions = {
    repository: IApiTokenRepository,
    /** What a value starts with, before an underscore. */
    prefix: string,
    /** The clock, in epoch milliseconds. Defaults to `Date.now`. */
    now?: () => number,
    /** The names of permissions no token may be given, whoever creates it. */
    undelegable?: string[],
    /**
     * Asked on every verification of a token with an owner; anything but `true`
     * refuses the token. Nothing is cached here. Without it, such a token works
     * until it expires or is revoked, whatever happens to its owner.
     */
    isOwnerActive?: (owner: ActorIdentity, signal?: AbortSignal) => Promise<boolean> | boolean,
};

/** A token an app's configuration gives. */
export type StaticApiToken = Pick<ApiToken, 'realmId' | 'realmName'> & {
    /** The secret, at least 16 characters. */
    value: string,
    /** Names the identity: two values with one name are one identity. */
    name: string,
    grants: Grant[],
};
