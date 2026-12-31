/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomBytes } from 'node:crypto';
import { API_TOKEN_IDENTITY_TYPE, PermissionError, PolicyIdentityDataValidator } from '@authup/access';
import type { ActorIdentity, Grant } from '@authup/access';
import { UpstreamError, ValidationError } from '@authup/errors';
import { createUUIDv7 } from '@authup/kit';
import { isGrantCovered, normalizeGrant, resolveDelegableGrants } from './delegation.ts';
import { ApiTokenError } from './error.ts';
import { hashValue } from './hash.ts';
import type { IApiTokenRepository } from './repository/index.ts';
import type {
    ApiToken,
    ApiTokenCreateInput,
    ApiTokenCreateResult,
    ApiTokenCreator,
    ApiTokenRecord,
    ApiTokenServiceOptions,
    ApiTokenTarget,
} from './types.ts';

const NAME_MAX_LENGTH = 128;
const LAST_USED_INTERVAL = 60_000;

function toToken(record: ApiTokenRecord) : ApiToken {
    const token : ApiToken & { hash?: string } = { ...record };

    delete token.hash;

    return token;
}

/** The target with the realm asked for, the creator's when none is. */
function resolveTarget(input: ApiTokenTarget, creator: ApiTokenCreator) : ApiTokenTarget {
    const isGiven = input.realmId !== undefined || input.realmName !== undefined;

    if (input.isOwned) {
        if (isGiven) {
            throw new ValidationError('An API token acting as its creator is of the creator\'s realm.');
        }

        return { isOwned: true };
    }

    const { realmId, realmName } = isGiven ? input : creator.identity;

    return {
        ...(typeof realmId === 'string' ? { realmId } : {}),
        ...(typeof realmName === 'string' ? { realmName } : {}),
    };
}

/**
 * Creates, verifies and revokes the tokens of one app. Who may create, list or
 * revoke a token is the app's own permission check, made before the call; that a
 * token gets nothing its creator lacks is decided here.
 */
export class ApiTokenService {
    protected repository: IApiTokenRepository;

    protected prefix: string;

    protected now: () => number;

    protected undelegable: ReadonlySet<string>;

    protected isOwnerActive: ApiTokenServiceOptions['isOwnerActive'];

    /** The tokens whose last use is being written right now. */
    protected touching = new Set<string>();

    constructor(options: ApiTokenServiceOptions) {
        if (!/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i.test(options.prefix)) {
            throw new ValidationError('The prefix of the API tokens must be letters and digits, separated by - or _.');
        }

        this.repository = options.repository;
        this.prefix = `${options.prefix}_`;
        this.now = options.now ?? Date.now;
        this.undelegable = new Set(options.undelegable);
        this.isOwnerActive = options.isOwnerActive;
    }

    /**
     * The widest grants the creator may pass on. Each, given to `create`
     * unchanged, with a narrower reach or with more policies, is accepted.
     */
    async getDelegableGrants(creator: ApiTokenCreator, target: ApiTokenTarget = {}) : Promise<Grant[]> {
        const grants = await resolveDelegableGrants(creator, resolveTarget(target, creator));

        return grants.filter((grant) => !this.undelegable.has(grant.permission.name));
    }

    /**
     * Rejects with a `PermissionError` naming the first grant the creator may not
     * pass on.
     */
    async create(input: ApiTokenCreateInput, creator: ApiTokenCreator) : Promise<ApiTokenCreateResult> {
        const createdAt = this.now();
        const name = typeof input.name === 'string' ? input.name.trim() : '';

        if (name.length === 0 || name.length > NAME_MAX_LENGTH) {
            throw new ValidationError(`The name of an API token needs 1 to ${NAME_MAX_LENGTH} characters.`);
        }

        this.assertExpiry(input.expiresAt, createdAt, creator);

        const id = createUUIDv7();
        const grants = await this.delegate(input, creator);
        const { isOwned, ...realm } = resolveTarget(input, creator);
        const {
            type,
            id: creatorId,
            realmId,
            realmName,
            clientId,
        } = creator.identity;

        // the rules the evaluator applies to an identity on every check
        const identity = await new PolicyIdentityDataValidator().run(isOwned ?
            {
                type,
                id: creatorId,
                realmId,
                realmName,
                clientId,
            } :
            {
                type: API_TOKEN_IDENTITY_TYPE,
                id,
                ...realm,
            }) as ActorIdentity;

        const creatorName = creator.token?.name ?? creator.name;
        const value = `${this.prefix}${randomBytes(32).toBase64({ alphabet: 'base64url', omitPadding: true })}`;
        const record : ApiTokenRecord = {
            id,
            name,
            grants,
            ...(isOwned ? { owner: identity } : realm),
            ...(input.expiresAt === undefined ? {} : { expiresAt: input.expiresAt }),
            createdAt,
            createdBy: {
                type,
                id: creatorId,
                ...(creatorName ? { name: creatorName } : {}),
            },
            hash: hashValue(value),
        };

        await this.repository.insert(record);

        return { token: toToken(record), value };
    }

    /**
     * The token of a value; undefined, without a read, for a value without the
     * app's prefix, which is another authenticator's. Rejects with an
     * `ApiTokenError` for one that is unknown, expired or of an inactive owner,
     * and with an `UpstreamError` when the owner could not be checked.
     */
    async verify(value: string, signal?: AbortSignal) : Promise<ApiToken | undefined> {
        if (!value.startsWith(this.prefix)) {
            return undefined;
        }

        const record = await this.repository.findOneByHash(hashValue(value));

        if (!record) {
            throw ApiTokenError.invalid();
        }

        const now = this.now();

        // written so that an unreadable expiry refuses
        if (record.expiresAt !== undefined && !(now < record.expiresAt)) {
            throw ApiTokenError.expired();
        }

        if (record.owner && this.isOwnerActive) {
            await this.assertOwnerActive(record.owner, signal);
        }

        if (record.lastUsedAt === undefined || now - record.lastUsedAt >= LAST_USED_INTERVAL) {
            this.touch(record.id, now);
        }

        return toToken(record);
    }

    async getMany() : Promise<ApiToken[]> {
        return (await this.repository.findMany()).map((record) => toToken(record));
    }

    async getOne(id: string) : Promise<ApiToken | undefined> {
        const record = await this.repository.findOneById(id);

        return record && toToken(record);
    }

    /**
     * Whether the token was there. Tokens it created stay: they name it in
     * `createdBy`.
     */
    async revoke(id: string) : Promise<boolean> {
        return this.repository.remove(id);
    }

    protected async assertOwnerActive(owner: ActorIdentity, signal?: AbortSignal) : Promise<void> {
        let isActive : unknown;

        try {
            isActive = await this.isOwnerActive!(owner, signal);
        } catch (cause) {
            signal?.throwIfAborted();

            throw new UpstreamError({ message: 'The owner of the API token could not be checked.', cause });
        }

        if (isActive !== true) {
            throw ApiTokenError.inactive();
        }
    }

    protected assertExpiry(expiresAt: number | undefined, now: number, creator: ApiTokenCreator) : void {
        if (expiresAt !== undefined && !(Number.isSafeInteger(expiresAt) && expiresAt > now)) {
            throw new ValidationError('The expiry of an API token must be a time in the future, in epoch milliseconds.');
        }

        // written so that an absent expiry, which compares false, refuses
        if (creator.expiresAt !== undefined && !((expiresAt ?? Infinity) <= creator.expiresAt)) {
            throw new ValidationError('An API token must expire no later than the one creating it.');
        }
    }

    protected async delegate(input: ApiTokenCreateInput, creator: ApiTokenCreator) : Promise<Grant[]> {
        if (!Array.isArray(input.grants) || input.grants.length === 0) {
            throw new ValidationError('An API token needs at least one grant.');
        }

        const held = await this.getDelegableGrants(creator, input);
        const grants = await Promise.all(input.grants.map((grant) => normalizeGrant(grant)));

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
        if (this.touching.has(id)) {
            return;
        }

        this.touching.add(id);

        const write = async () => this.repository.setLastUsedAt(id, now);

        write().catch(() => {}).finally(() => this.touching.delete(id));
    }
}
