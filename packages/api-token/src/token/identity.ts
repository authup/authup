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

/** By the rules of the evaluator, which denies everything to an identity they refuse. It reads no names. */
export async function parseIdentity(identity: ActorIdentity) : Promise<ActorIdentity> {
    const { name, clientName } = identity;
    const parsed = await new PolicyIdentityDataValidator().run({ ...identity, grants: undefined });

    return compact({
        ...parsed,
        name,
        clientName,
    }) as ActorIdentity;
}

export function isLogin(identity: ActorIdentity) : boolean {
    return identity.type === 'user' || identity.type === 'client';
}

/**
 * The identity of the owner, undefined for a token of nobody. Never a guess: an
 * owner lost in part refuses the token.
 */
export async function readOwner(token: ApiToken) : Promise<ActorIdentity | undefined> {
    if (!token.owner) {
        return undefined;
    }

    const owner = await parseIdentity(token.owner).catch(() => undefined);

    if (!owner || !isLogin(owner)) {
        throw ApiTokenError.damaged();
    }

    return owner;
}
