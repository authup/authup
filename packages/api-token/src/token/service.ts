/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomBytes } from 'node:crypto';
import { PermissionError } from '@authup/access';
import type { ActorIdentity, Grant } from '@authup/access';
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
import { systemClock } from '../clock/index.ts';
import type { IClock } from '../clock/index.ts';
import {
    assertGrantLimits,
    assertNoForeignPattern,
    isGrantCovered,
    normalizeGrant,
    resolveDelegableGrants,
} from '../grant/index.ts';
import { compact, hashValue, untilAborted } from '../utils/index.ts';
import { ApiTokenError } from './error.ts';
import { isLogin, parseIdentity, readOwner } from './identity.ts';
import type {
    ApiToken,
    ApiTokenCreateInput,
    ApiTokenOwner,
    ApiTokenServiceOptions,
    IApiTokenRepository,
    IApiTokenService,
} from './types.ts';

const NAME_MAX_LENGTH = 128;
const LAST_USED_INTERVAL = 60_000;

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

/** Each grant covered by one of `held`, all normalized. */
function pickCovered(grants: Grant[], held: Grant[]) : Grant[] {
    return grants.filter((grant) => held.some((parent) => isGrantCovered(parent, grant)));
}

/**
 * Creates, verifies and revokes the tokens of one app. No method knows who
 * calls: who may create, read or revoke a token is the app's own permission
 * check, made before the call. That a token gets nothing its owner lacks
 * is decided here.
 */
export class ApiTokenService implements IApiTokenService {
    protected repository: IApiTokenRepository;

    protected prefix: string;

    protected clock: IClock;

    protected definitions: ApiTokenServiceOptions['definitions'];

    protected resolveOwnerGrants: ApiTokenServiceOptions['resolveOwnerGrants'];

    protected onError: ApiTokenServiceOptions['onError'];

    constructor(options: ApiTokenServiceOptions) {
        // no underscore, so that no value of `app-ci` begins as one of `app`
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(options.prefix)) {
            throw new ValidationError('The prefix of the API tokens must be letters and digits, separated by -.');
        }

        if (typeof options.resolveOwnerGrants === 'function' && !options.definitions) {
            throw new ValidationError('With resolveOwnerGrants, the definitions of the permissions are needed.');
        }

        this.repository = options.repository;
        this.prefix = `${options.prefix}_`;
        this.clock = options.clock ?? systemClock;
        this.definitions = options.definitions;
        this.resolveOwnerGrants = options.resolveOwnerGrants;
        this.onError = options.onError;
    }

    /**
     * The widest grants the owner may pass on. Each, given to `create`
     * unchanged, with a narrower reach or with more policies, is accepted.
     */
    async getDelegableGrants(
        owner: ApiTokenOwner & { grants: Grant[] },
        { actsAsOwner = false }: Pick<ApiTokenCreateInput, 'actsAsOwner'> = {},
    ) : Promise<Grant[]> {
        const { grants, ...input } = owner;

        if (!Array.isArray(grants)) {
            throw new ValidationError('What an owner may pass on needs the grants of the owner.');
        }

        await this.resolveOwner(input, actsAsOwner);

        return this.resolveHeld(grants, actsAsOwner);
    }

    /**
     * Answers the token and the secret its client sends, which is not stored and
     * cannot be read again. Rejects with a `PermissionError` naming the first
     * grant that may not be passed on.
     */
    async create(input: ApiTokenCreateInput) : Promise<{ token: ApiToken, value: string }> {
        // read once: what is checked is what is stored
        const {
            name: nameInput,
            grants: asked,
            expiresAt,
            owner: ownerInput,
            actsAsOwner = false,
        } = input;

        const name = typeof nameInput === 'string' ? nameInput.trim() : '';
        const createdAt = this.clock.now();

        if (name.length === 0 || name.length > NAME_MAX_LENGTH) {
            throw new ValidationError(`The name of an API token needs 1 to ${NAME_MAX_LENGTH} characters.`);
        }

        if (expiresAt !== undefined && !(Number.isSafeInteger(expiresAt) && expiresAt > createdAt)) {
            throw new ValidationError('The expiry of an API token must be a time in the future, in epoch milliseconds.');
        }

        if (actsAsOwner && this.resolveOwnerGrants !== 'unchecked' && typeof this.resolveOwnerGrants !== 'function') {
            throw new ValidationError('An API token acting as its owner needs resolveOwnerGrants: a function, or \'unchecked\' to go without.');
        }

        if (!Array.isArray(asked) || asked.length === 0) {
            throw new ValidationError('An API token needs at least one grant.');
        }

        assertGrantLimits(asked);

        if (ownerInput === undefined) {
            throw new ValidationError('An API token needs an owner, or null for a token of nobody.');
        }

        const {
            grants: limit,
            name: ownerName,
            ...identity
        } = ownerInput ?? { grants: null };

        if (limit !== null && !Array.isArray(limit)) {
            throw new ValidationError('The owner of an API token needs the grants they hold, or null to take those of the token as given.');
        }

        const owner = await this.resolveOwner(ownerInput && identity as ActorIdentity, actsAsOwner);
        const grants = limit ?
            await this.delegate(asked, await this.resolveHeld(limit, actsAsOwner)) :
            await Promise.all(asked.map((grant) => normalizeGrant(grant)));
        const value = `${this.prefix}${randomBytes(32).toBase64({ alphabet: 'base64url', omitPadding: true })}`;

        const record : ApiToken = compact({
            id: createUUIDv7(),
            name,
            grants,
            actsAsOwner: !!actsAsOwner,
            expiresAt,
            createdAt,
            ownerType: owner?.type,
            ownerId: owner?.id,
            ownerRealmId: owner?.realmId,
            ownerRealmName: owner?.realmName,
            ownerClientId: owner?.clientId,
            ownerName,
            hash: hashValue(value),
        });

        await this.repository.insert(record);

        return {
            token: omitRecord(record, ['hash']),
            value,
        };
    }

    /**
     * The token of a value, one acting as its owner with only those of its grants
     * the owner holds now; undefined, without a read, for a value without the
     * app's prefix, which is another authenticator's. Rejects with an
     * `ApiTokenError` for one that is unknown, expired, damaged or of an owner
     * who is not active, with an `UpstreamError` when the owner could not be
     * resolved, and with the reason of the signal once that is aborted.
     */
    async verify(value: string, signal?: AbortSignal) : Promise<ApiToken | undefined> {
        signal?.throwIfAborted();

        if (typeof value !== 'string' || !value.startsWith(this.prefix)) {
            return undefined;
        }

        const record = await untilAborted(
            () => this.repository.findOneBy({ hash: hashValue(value) }),
            signal,
        );

        if (!record) {
            throw ApiTokenError.invalid();
        }

        const token = compact(omitRecord(record, ['hash']));

        // written so that an unreadable expiry refuses
        if (token.expiresAt !== undefined && !(this.clock.now() < token.expiresAt)) {
            throw ApiTokenError.expired();
        }

        const owner = await readOwner(token);
        const grants = owner && token.actsAsOwner ?
            await this.narrowToOwner(token.grants, owner, signal) :
            token.grants;

        signal?.throwIfAborted();

        // not before the owner was resolved, which may take long; two writes at once may still land in either order
        const now = this.clock.now();

        if (token.lastUsedAt === undefined || now - token.lastUsedAt >= LAST_USED_INTERVAL) {
            this.touch(token.id, now);
        }

        return { ...token, grants };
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

    /** The identity of the owner, undefined for a token of nobody. */
    protected async resolveOwner(input: ActorIdentity | null, actsAsOwner: boolean) : Promise<ActorIdentity | undefined> {
        const owner = input ? await parseIdentity(input) : undefined;

        if (actsAsOwner && !(owner && isLogin(owner))) {
            throw new ValidationError('An API token can only act as a user or client.');
        }

        return owner;
    }

    /** What an owner holding the grants may pass on to a token. */
    protected async resolveHeld(grants: Grant[], actsAsOwner: boolean, signal?: AbortSignal) : Promise<Grant[]> {
        const { definitions: source } = this;

        if (!source) {
            throw new ValidationError('The grants of an owner can only be read with the definitions of the permissions.');
        }

        let definitions : Grant[];

        try {
            definitions = typeof source === 'function' ?
                await untilAborted(async () => source(signal), signal) :
                source;

            if (!Array.isArray(definitions)) {
                throw new TypeError('The definitions of the permissions are no list.');
            }
        } catch (cause) {
            signal?.throwIfAborted();

            throw new UpstreamError({ message: 'The definitions of the permissions could not be loaded.', cause });
        }

        return resolveDelegableGrants({ definitions, grants }, actsAsOwner);
    }

    /** Those of the grants the owner could still pass on. */
    protected async narrowToOwner(grants: Grant[], owner: ActorIdentity, signal?: AbortSignal) : Promise<Grant[]> {
        const { resolveOwnerGrants } = this;

        if (resolveOwnerGrants === 'unchecked') {
            return grants;
        }

        if (typeof resolveOwnerGrants !== 'function') {
            throw ApiTokenError.ownerUnsupported();
        }

        let current : Grant[] | null | undefined;

        try {
            current = await untilAborted(async () => resolveOwnerGrants({ ...owner }, signal), signal);

            if (current && !Array.isArray(current)) {
                throw new TypeError('The grants of the owner are no list.');
            }
        } catch (cause) {
            signal?.throwIfAborted();

            throw new UpstreamError({ message: 'The owner of the API token could not be resolved.', cause });
        }

        if (!current) {
            throw ApiTokenError.ownerInactive();
        }

        const held = await this.resolveHeld(current, true, signal);

        return pickCovered(await Promise.all(grants.map((grant) => normalizeGrant(grant))), held);
    }

    /** The grants asked for, normalized, each covered by one of `held`. */
    protected async delegate(asked: Grant[], held: Grant[]) : Promise<Grant[]> {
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
