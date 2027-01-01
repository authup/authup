/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PolicyIdentityDataValidator } from '@authup/access';
import type { ActorIdentity } from '@authup/access';
import { compact } from '../utils/index.ts';
import { ApiTokenError } from './error.ts';
import type { ApiToken } from './types.ts';

/** By the rules of the evaluator, which denies everything to an identity they refuse. */
export async function parseIdentity(identity: ActorIdentity) : Promise<ActorIdentity> {
    return await new PolicyIdentityDataValidator().run({ ...identity, grants: undefined }) as ActorIdentity;
}

export function isLogin(identity: ActorIdentity) : boolean {
    return identity.type === 'user' || identity.type === 'client';
}

/**
 * The identity of the owner, undefined for a token of nobody. Never a guess: an
 * owner lost in part or a lost mark refuses the token.
 */
export async function readOwner(token: ApiToken) : Promise<ActorIdentity | undefined> {
    const {
        actsAsOwner,
        ownerType: type,
        ownerId: id,
        ownerRealmId: realmId,
        ownerRealmName: realmName,
        ownerClientId: clientId,
        ownerName,
    } = token;

    const isOwned = [type, id, realmId, realmName, clientId, ownerName].some((value) => value !== undefined);

    if (actsAsOwner === false && !isOwned) {
        return undefined;
    }

    const owner = await parseIdentity({
        type,
        id,
        realmId,
        realmName,
        clientId,
    } as ActorIdentity).catch(() => undefined);

    if (!owner || typeof actsAsOwner !== 'boolean' || (actsAsOwner && !isLogin(owner))) {
        throw ApiTokenError.damaged();
    }

    return compact(owner);
}
