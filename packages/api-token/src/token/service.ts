/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomBytes } from 'node:crypto';
import { PermissionError } from '@authup/access';
import type { ActorIdentity, AuthorizationSnapshot, Grant } from '@authup/access';
import { UpstreamError, ValidationError } from '@authup/errors';
import { createUUIDv7, omitRecord } from '@authup/kit';
import { defineQuery, mergeQueries } from '@rapiq/core';
import type { IQuery, QueryBuildInput } from '@rapiq/core';
import { defineEntityQuery } from 'repoly';
import type { EntityRepositoryFindManyResult } from 'repoly';
import { API_TOKEN_IDENTITY_TYPE, createApiTokenActor, parseIdentity } from '../actor/index.ts';
import type { ApiTokenActor } from '../actor/index.ts';
import { systemClock } from '../clock/index.ts';
import type { IClock } from '../clock/index.ts';
import {
    assertGrantLimits,
    assertNoForeignPattern,
    isGrantCovered,
    normalizeGrant,
    resolveDelegableGrants,
} from '../grant/index.ts';
import { hashValue, untilAborted } from '../utils/index.ts';
import { ApiTokenError } from './error.ts';
import type {
    ApiToken,
    ApiTokenCreateInput,
    ApiTokenCreator,
    ApiTokenRecord,
    ApiTokenServiceOptions,
    IApiTokenRepository,
    IApiTokenService,
} from './types.ts';

const NAME_MAX_LENGTH = 128;
const LAST_USED_INTERVAL = 60_000;

/** Without the members a caller left out or a storage answers as null. */
function compact<T extends object>(input: T) : { [K in keyof T]: Exclude<T[K], null> } {
    return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== null && value !== undefined)) as any;
}

function isLogin(identity: ActorIdentity) : boolean {
    return identity.type === 'user' || identity.type === 'client';
}

/** The identity a stored token acts as. Never a guess: a lost creator or mark refuses the token. */
async function resolveTokenIdentity({
    id,
    isOwned,
    createdBy,
}: ApiToken) : Promise<ActorIdentity> {
    const creator = await parseIdentity(createdBy).catch(() => undefined);

    if (!creator || typeof isOwned !== 'boolean' || (isOwned && !isLogin(creator))) {
        throw ApiTokenError.inactive();
    }

    return isOwned ? creator : {
        type: API_TOKEN_IDENTITY_TYPE,
        id,
        realmId: creator.realmId,
        realmName: creator.realmName,
    };
}

/** The identity of a creator who may create the token. */
async function resolveCreatorIdentity(creator: ApiTokenCreator, isOwned: boolean) : Promise<ActorIdentity> {
    const { token, identity } = creator;

    if (token === undefined) {
        throw new ValidationError('The creator of an API token must name the token it is signed in by, or null for a login.');
    }

    if (token ? token.isStatic !== true : !isLogin(identity)) {
        throw new ValidationError('An API token cannot create or offer API tokens. Sign in as a user or client.');
    }

    if (isOwned && token) {
        throw new ValidationError('Only a user or client can create an API token acting as them.');
    }

    return parseIdentity(identity);
}

/**
 * Creates, verifies and revokes the tokens of one app. No method but `create`
 * and `getDelegableGrants` knows who calls: who may create, read or revoke a
 * token is the app's own permission check, made before the call. That a token
 * gets nothing its creator lacks is decided here.
 */
export class ApiTokenService implements IApiTokenService {
    protected repository: IApiTokenRepository;

    protected prefix: string;

    protected clock: IClock;

    protected undelegable: ReadonlySet<string>;

    protected isOwnerActive: ApiTokenServiceOptions['isOwnerActive'];

    constructor(options: ApiTokenServiceOptions) {
        // no underscore, so that no value of `app-ci` begins as one of `app`
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(options.prefix)) {
            throw new ValidationError('The prefix of the API tokens must be letters and digits, separated by -.');
        }

        this.repository = options.repository;
        this.prefix = `${options.prefix}_`;
        this.clock = options.clock ?? systemClock;
        this.undelegable = new Set(options.undelegable);
        this.isOwnerActive = options.isOwnerActive;
    }

    /**
     * The widest grants the creator may pass on. Each, given to `create`
     * unchanged, with a narrower reach or with more policies, is accepted.
     */
    async getDelegableGrants(
        creator: ApiTokenCreator,
        { isOwned = false }: Pick<ApiTokenCreateInput, 'isOwned'> = {},
    ) : Promise<Grant[]> {
        await resolveCreatorIdentity(creator, isOwned);

        return this.resolveGrants(creator.snapshot, isOwned);
    }

    /**
     * Answers the token and the secret its client sends, which is not stored and
     * cannot be read again. Rejects with a `PermissionError` naming the first
     * grant the creator may not pass on.
     */
    async create(input: ApiTokenCreateInput, creator: ApiTokenCreator) : Promise<{ token: ApiToken, value: string }> {
        // read once: what is checked is what is stored
        const {
            name: nameInput,
            grants: asked,
            expiresAt,
            isOwned = false,
        } = input;
        const name = typeof nameInput === 'string' ? nameInput.trim() : '';
        const createdAt = this.clock.now();

        if (name.length === 0 || name.length > NAME_MAX_LENGTH) {
            throw new ValidationError(`The name of an API token needs 1 to ${NAME_MAX_LENGTH} characters.`);
        }

        if (expiresAt !== undefined && !(Number.isSafeInteger(expiresAt) && expiresAt > createdAt)) {
            throw new ValidationError('The expiry of an API token must be a time in the future, in epoch milliseconds.');
        }

        if (isOwned && this.isOwnerActive !== false && typeof this.isOwnerActive !== 'function') {
            throw new ValidationError('An API token acting as its creator needs isOwnerActive: a function, or false to go without.');
        }

        const identity = await resolveCreatorIdentity(creator, isOwned);
        const grants = await this.delegate(asked, creator.snapshot, isOwned);
        const value = `${this.prefix}${randomBytes(32).toBase64({ alphabet: 'base64url', omitPadding: true })}`;
        const record : ApiTokenRecord = compact({
            id: createUUIDv7(),
            name,
            grants,
            isOwned: !!isOwned,
            expiresAt,
            createdAt,
            createdBy: compact({ ...identity, name: creator.token?.name ?? creator.name }),
            hash: hashValue(value),
        });

        await this.repository.insert(record);

        return {
            token: compact(omitRecord(record, ['hash'])),
            value,
        };
    }

    /**
     * The actor of a value; undefined, without a read, for a value without the
     * app's prefix, which is another authenticator's. Rejects with an
     * `ApiTokenError` for one that is unknown, expired or of an owner who is not
     * active, with an `UpstreamError` when the owner could not be checked, and
     * with the reason of the signal once that is aborted.
     */
    async verify(value: string, signal?: AbortSignal) : Promise<ApiTokenActor | undefined> {
        signal?.throwIfAborted();

        if (typeof value !== 'string' || !value.startsWith(this.prefix)) {
            return undefined;
        }

        const record = await untilAborted(() => this.repository.findOneBy({ hash: hashValue(value) }), signal);

        if (!record) {
            throw ApiTokenError.invalid();
        }

        const token = compact(omitRecord(record, ['hash']));

        // written so that an unreadable expiry refuses
        if (token.expiresAt !== undefined && !(this.clock.now() < token.expiresAt)) {
            throw ApiTokenError.expired();
        }

        const identity = await resolveTokenIdentity(token);

        if (token.isOwned) {
            await this.assertOwnerActive(identity, signal);
        }

        const actor = await createApiTokenActor(token, identity, false);

        signal?.throwIfAborted();

        // not before the owner was asked, which may take long; two writes at once may still land in either order
        const now = this.clock.now();

        if (token.lastUsedAt === undefined || now - token.lastUsedAt >= LAST_USED_INTERVAL) {
            this.touch(token.id, now);
        }

        return actor;
    }

    /** The tokens a query asks for, all without one, expired ones included. The oldest come first unless it sorts. */
    async getMany(query?: IQuery | QueryBuildInput<ApiToken>) : Promise<EntityRepositoryFindManyResult<ApiToken>> {
        const { data, meta } = await this.repository.findMany(mergeQueries(
            defineEntityQuery(query),
            defineQuery<ApiToken>({ sorts: 'createdAt' }),
        ));

        return {
            meta,
            data: data.map((record) => compact(omitRecord(record, ['hash']))),
        };
    }

    async getOne(id: string) : Promise<ApiToken | undefined> {
        const record = await this.repository.findOneById(id);

        return record ? compact(omitRecord(record, ['hash'])) : undefined;
    }

    /** Whether the token was there. */
    async revoke(id: string) : Promise<boolean> {
        return this.repository.removeById(id);
    }

    protected async assertOwnerActive(owner: ActorIdentity, signal?: AbortSignal) : Promise<void> {
        const { isOwnerActive } = this;

        if (isOwnerActive === false) {
            return;
        }

        if (typeof isOwnerActive !== 'function') {
            throw ApiTokenError.inactive();
        }

        let isActive : unknown;

        try {
            isActive = await untilAborted(async () => isOwnerActive(owner, signal), signal);
        } catch (cause) {
            signal?.throwIfAborted();

            throw new UpstreamError({ message: 'The owner of the API token could not be checked.', cause });
        }

        if (isActive !== true) {
            throw ApiTokenError.inactive();
        }
    }

    protected async resolveGrants(snapshot: AuthorizationSnapshot, isOwned: boolean) : Promise<Grant[]> {
        const grants = await resolveDelegableGrants(snapshot, isOwned);

        return grants.filter((grant) => !this.undelegable.has(grant.permission.name));
    }

    protected async delegate(asked: Grant[], snapshot: AuthorizationSnapshot, isOwned: boolean) : Promise<Grant[]> {
        if (!Array.isArray(asked) || asked.length === 0) {
            throw new ValidationError('An API token needs at least one grant.');
        }

        assertGrantLimits(asked);

        const held = await this.resolveGrants(snapshot, isOwned);
        const grants = await Promise.all(asked.map((grant) => normalizeGrant(grant)));

        assertNoForeignPattern(grants, held);

        for (const grant of grants) {
            const isCovered = held.some((parent) => isGrantCovered(parent, grant));

            if (!isCovered) {
                throw PermissionError.denied(grant.permission.name);
            }
        }

        return grants;
    }

    /** Never awaited: neither a slow nor a failing write is the request's concern. */
    protected touch(id: string, now: number) : void {
        const write = async () => this.repository.updateById(id, { lastUsedAt: now }, { load: false });

        write().catch(() => {});
    }
}
