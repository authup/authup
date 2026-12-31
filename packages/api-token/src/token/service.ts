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
import {
    Query,
    collectConditionFields,
    defineQuery,
    isGroupedQuery,
    mergeQueries,
} from '@rapiq/core';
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

/** `hash` is no part of what is answered, so a query may not ask about it either. */
function assertNoHash(query: IQuery) : void {
    const names = [
        ...collectConditionFields(query.filters),
        ...query.sorts.value.map((sort) => sort.name),
    ];

    const isHashNamed = names.some((name) => name.split('.').includes('hash'));

    if (isHashNamed) {
        throw new ValidationError('API tokens cannot be filtered or sorted by their hash.');
    }
}

/** The identity of the creator. Never a guess: a lost creator or mark refuses the token. */
async function readCreator(token: ApiToken) : Promise<ActorIdentity> {
    const creator = await parseIdentity({
        type: token.creatorType,
        id: token.creatorId,
        realmId: token.creatorRealmId,
        realmName: token.creatorRealmName,
        clientId: token.creatorClientId,
    }).catch(() => undefined);

    if (!creator || typeof token.actsAsCreator !== 'boolean' || (token.actsAsCreator && !isLogin(creator))) {
        throw ApiTokenError.damaged();
    }

    return compact(creator);
}

/** The identity of a creator who may create the token. */
async function resolveCreatorIdentity(creator: ApiTokenCreator, actsAsCreator: boolean) : Promise<ActorIdentity> {
    const { token, identity } = creator;

    if (token === undefined) {
        throw new ValidationError('The creator of an API token must name the token it is signed in by, or null for a login.');
    }

    if (token ? token.isStatic !== true : !isLogin(identity)) {
        throw new ValidationError('An API token cannot create or offer API tokens. Sign in as a user or client.');
    }

    if (actsAsCreator && token) {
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

    protected resolveCreatorSnapshot: ApiTokenServiceOptions['resolveCreatorSnapshot'];

    protected onError: ApiTokenServiceOptions['onError'];

    constructor(options: ApiTokenServiceOptions) {
        // no underscore, so that no value of `app-ci` begins as one of `app`
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(options.prefix)) {
            throw new ValidationError('The prefix of the API tokens must be letters and digits, separated by -.');
        }

        this.repository = options.repository;
        this.prefix = `${options.prefix}_`;
        this.clock = options.clock ?? systemClock;
        this.resolveCreatorSnapshot = options.resolveCreatorSnapshot;
        this.onError = options.onError;
    }

    /**
     * The widest grants the creator may pass on. Each, given to `create`
     * unchanged, with a narrower reach or with more policies, is accepted.
     */
    async getDelegableGrants(
        creator: ApiTokenCreator,
        { actsAsCreator = false }: Pick<ApiTokenCreateInput, 'actsAsCreator'> = {},
    ) : Promise<Grant[]> {
        await resolveCreatorIdentity(creator, actsAsCreator);

        return resolveDelegableGrants(creator.snapshot, actsAsCreator);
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
            actsAsCreator = false,
        } = input;
        const name = typeof nameInput === 'string' ? nameInput.trim() : '';
        const createdAt = this.clock.now();

        if (name.length === 0 || name.length > NAME_MAX_LENGTH) {
            throw new ValidationError(`The name of an API token needs 1 to ${NAME_MAX_LENGTH} characters.`);
        }

        if (expiresAt !== undefined && !(Number.isSafeInteger(expiresAt) && expiresAt > createdAt)) {
            throw new ValidationError('The expiry of an API token must be a time in the future, in epoch milliseconds.');
        }

        if (actsAsCreator && this.resolveCreatorSnapshot !== 'unchecked' && typeof this.resolveCreatorSnapshot !== 'function') {
            throw new ValidationError('An API token acting as its creator needs resolveCreatorSnapshot: a function, or \'unchecked\' to go without.');
        }

        const identity = await resolveCreatorIdentity(creator, actsAsCreator);
        const grants = await this.delegate(asked, creator.snapshot, actsAsCreator);
        const value = `${this.prefix}${randomBytes(32).toBase64({ alphabet: 'base64url', omitPadding: true })}`;
        const record : ApiToken = compact({
            id: createUUIDv7(),
            name,
            grants,
            actsAsCreator: !!actsAsCreator,
            expiresAt,
            createdAt,
            creatorType: identity.type,
            creatorId: identity.id,
            creatorRealmId: identity.realmId,
            creatorRealmName: identity.realmName,
            creatorClientId: identity.clientId,
            creatorName: creator.token?.name ?? creator.name,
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
     * `ApiTokenError` for one that is unknown, expired, damaged or of a creator
     * who is not active, with an `UpstreamError` when the creator could not be
     * resolved, and with the reason of the signal once that is aborted.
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

        const creator = await readCreator(token);
        const actor = token.actsAsCreator ?
            await createApiTokenActor({ ...token, grants: await this.narrowToCreator(token.grants, creator, signal) }, creator, false) :
            await createApiTokenActor(token, {
                type: API_TOKEN_IDENTITY_TYPE,
                id: token.id,
                realmId: creator.realmId,
                realmName: creator.realmName,
            }, false);

        signal?.throwIfAborted();

        // not before the creator was resolved, which may take long; two writes at once may still land in either order
        const now = this.clock.now();

        if (token.lastUsedAt === undefined || now - token.lastUsedAt >= LAST_USED_INTERVAL) {
            this.touch(token.id, now);
        }

        return actor;
    }

    /**
     * The tokens a query asks for, all without one, expired ones included. The
     * oldest come first unless it sorts. Tokens come whole: fields and relations
     * of the query are ignored.
     */
    async getMany(query?: IQuery | QueryBuildInput<ApiToken>) : Promise<EntityRepositoryFindManyResult<ApiToken>> {
        const input = defineEntityQuery(query);

        if (isGroupedQuery(input)) {
            throw new ValidationError('API tokens cannot be grouped.');
        }

        assertNoHash(input);

        const {
            filters,
            sorts,
            pagination,
        } = input;
        const { data, meta } = await this.repository.findMany(mergeQueries(
            new Query({
                filters,
                sorts,
                pagination,
            }),
            defineQuery<ApiToken>({ sorts: 'createdAt' }),
        ));

        return { data: data.map((record) => compact(omitRecord(record, ['hash']))), meta };
    }

    async getOne(id: string) : Promise<ApiToken | undefined> {
        const record = await this.repository.findOneById(id);

        return record ? compact(omitRecord(record, ['hash'])) : undefined;
    }

    /** Whether the token was there. */
    async revoke(id: string) : Promise<boolean> {
        return this.repository.removeById(id);
    }

    /** Those of the grants the creator could still pass on. */
    protected async narrowToCreator(grants: Grant[], creator: ActorIdentity, signal?: AbortSignal) : Promise<Grant[]> {
        const { resolveCreatorSnapshot } = this;

        if (resolveCreatorSnapshot === 'unchecked') {
            return grants;
        }

        if (typeof resolveCreatorSnapshot !== 'function') {
            throw ApiTokenError.creatorUnsupported();
        }

        let held : Grant[] | undefined;

        try {
            held = await untilAborted(async () => {
                const snapshot = await resolveCreatorSnapshot({ ...creator }, signal);

                return snapshot ? resolveDelegableGrants(snapshot, true) : undefined;
            }, signal);
        } catch (cause) {
            signal?.throwIfAborted();

            throw new UpstreamError({ message: 'The creator of the API token could not be resolved.', cause });
        }

        if (!held) {
            throw ApiTokenError.creatorInactive();
        }

        const normalized = await Promise.all(grants.map((grant) => normalizeGrant(grant)));

        return normalized.filter((grant) => held.some((parent) => isGrantCovered(parent, grant)));
    }

    protected async delegate(asked: Grant[], snapshot: AuthorizationSnapshot, actsAsCreator: boolean) : Promise<Grant[]> {
        if (!Array.isArray(asked) || asked.length === 0) {
            throw new ValidationError('An API token needs at least one grant.');
        }

        assertGrantLimits(asked);

        const held = await resolveDelegableGrants(snapshot, actsAsCreator);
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

        write()
            .catch((error: unknown) => this.onError?.(error))
            .catch(() => {});
    }
}
