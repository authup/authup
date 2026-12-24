/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isUUID } from '@authup/kit';
import type { ObjectLiteral } from '@authup/kit';
import { ValidationError } from '@authup/errors';
import type { Client, Realm } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { IEntityRepository } from 'repoly';
import type { IRealmRepository } from '../realm/types.ts';
import type { IdOrNameCondition } from '../id-or-name.ts';
import type { ClientOwnedReadOptions, ClientOwnedRowKeyContext } from './types.ts';
import { buildColumnConditions } from '../conditions.ts';
import { findOneByIdOrNameKey } from '../id-or-name.ts';

type ClientOwnedInput = {
    clientId?: string | null,
    client?: Pick<Client, 'realmId'> | null,
    realmId?: string | null,
};

/**
 * Settle the realm of a row a client owns: a missing realm takes the
 * owning client's, a different one is refused.
 *
 * Reads the client relation validateRelations loaded onto the input.
 */
export function applyOwningClientRealm(input: ClientOwnedInput): void {
    if (!input.clientId) {
        return;
    }

    if (!input.client) {
        throw new ValidationError('The owning client could not be resolved.');
    }

    if (!input.realmId) {
        input.realmId = input.client.realmId;

        return;
    }

    // Ids are compared case-insensitively: a uuid spelled in upper case
    // names the same realm.
    if (input.realmId.toLowerCase() !== input.client.realmId.toLowerCase()) {
        throw new ValidationError('The realm must be the realm of the owning client.');
    }
}

type ClientOwnedRow = {
    realmId: string | null,
    clientId: string | null,
    client?: Pick<Client, 'realmId'> | null,
};

export type ClientOwnedRowLookupContext<T extends ClientOwnedRow> = {
    repository: Pick<IEntityRepository<T>, 'findOneBy' | 'validateRelations'>,
    realmRepository: Pick<IRealmRepository, 'resolveOrFail'>,
    actor: ActorContext,
    /**
     * The permissions a caller needs to write the entity at all (create and
     * update), checked before the owning client is looked up.
     */
    permissionNames: string[],
};

/**
 * Find the row a save of a client-ownable entity (permission, role)
 * addresses: by id the one row, by name the row a create with the same
 * body would write. A uuid-shaped key matching no id is tried as a name.
 *
 * - a `realmId` in the body pins that realm (a key that does not resolve
 *   is refused) and, for a name key, the owning client or none;
 * - a UUID key without a realm names one specific row;
 * - a name key with an owning client and no realm pins that client and
 *   its realm;
 * - a name key with neither addresses the global row no client owns.
 */
export async function findClientOwnedRowForSave<T extends ClientOwnedRow>(
    key: string,
    data: Record<string, any>,
    ctx: ClientOwnedRowLookupContext<T>,
): Promise<T | null> {
    const realm = typeof data.realmId === 'string' ?
        await ctx.realmRepository.resolveOrFail(data.realmId) :
        undefined;

    if (realm) {
        // a realm named by a (possibly uuid-shaped) name is stored by its id
        data.realmId = realm.id;
    }

    return findOneByIdOrNameKey(key, ctx.repository, (where) => findClientOwnedRow(where, data, ctx, realm));
}

async function findClientOwnedRow<T extends ClientOwnedRow>(
    where: IdOrNameCondition,
    data: Record<string, any>,
    ctx: ClientOwnedRowLookupContext<T>,
    realm: Realm | undefined,
): Promise<T | null> {
    if (realm) {
        return ctx.repository.findOneBy(buildColumnConditions({
            ...where,
            realmId: realm.id,
            ...(where.id ? {} : { clientId: typeof data.clientId === 'string' ? data.clientId : null }),
        }));
    }

    if (where.id) {
        return ctx.repository.findOneBy(buildColumnConditions(where));
    }

    if (typeof data.clientId === 'string') {
        // The owning client is looked up only once the caller may write the
        // entity at all, so the lookup is no probe for which clients exist.
        // A malformed client id addresses no row; a well-formed one that
        // names no client makes validateRelations refuse the request (400).
        await ctx.actor.permissionEvaluator.preEvaluateOneOf({ name: ctx.permissionNames });

        if (!isUUID(data.clientId)) {
            return null;
        }

        const probe = { clientId: data.clientId } as Partial<T>;

        await ctx.repository.validateRelations(probe);

        if (!probe.client) {
            return null;
        }

        return ctx.repository.findOneBy(buildColumnConditions({
            ...where,
            realmId: probe.client.realmId,
            clientId: data.clientId,
        }));
    }

    return ctx.repository.findOneBy(buildColumnConditions({
        ...where,
        realmId: null,
        clientId: null,
    }));
}

/**
 * Find the row a read or a check of a client-ownable entity (permission,
 * role, policy) addresses: by id the one row, by name the row the given
 * client owns, or with no client the clientless row only, never a
 * namesake a client owns.
 *
 * The client key is a uuid, or a name looked up in the given realm: client
 * names repeat across realms, so a name without a realm matches nothing.
 */
export async function findClientOwnedRowByKey<T extends ClientOwnedRow>(
    key: string,
    ctx: ClientOwnedRowKeyContext<T>,
    options: ClientOwnedReadOptions = {},
): Promise<T | null> {
    return findOneByIdOrNameKey(key, ctx.repository, async (where) => {
        if (where.id) {
            return ctx.repository.findOneBy(buildColumnConditions(where));
        }

        const criteria: Record<string, string | null | undefined> = { ...where, clientId: null };

        if (typeof options.realmKey === 'string') {
            const realmId = await ctx.realmRepository.resolveId(options.realmKey);

            if (!realmId) {
                return null;
            }

            criteria.realmId = realmId;
        } else if (options.realmKey === null && !options.clientKey) {
            criteria.realmId = null;
        }

        if (options.clientKey) {
            const clientId = await resolveOwningClientId(options.clientKey, criteria.realmId, ctx);

            if (!clientId) {
                return null;
            }

            criteria.clientId = clientId;
        }

        return ctx.repository.findOneBy(buildColumnConditions(criteria));
    });
}

async function resolveOwningClientId<T extends ObjectLiteral>(
    key: string,
    realmId: string | null | undefined,
    ctx: ClientOwnedRowKeyContext<T>,
): Promise<string | null> {
    if (isUUID(key)) {
        return key.toLowerCase();
    }

    if (!realmId) {
        return null;
    }

    const client = await ctx.clientRepository.findOneBy({
        name: key.trim().toLowerCase(),
        realmId,
    });

    return client ? client.id : null;
}
