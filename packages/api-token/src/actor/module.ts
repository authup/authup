/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createAuthorizationSnapshotEvaluator } from '@authup/access';
import { buildTokenSnapshot, normalizeGrant } from '../grant/index.ts';
import { readOwner } from '../token/identity.ts';
import type { ApiToken } from '../token/index.ts';
import { API_TOKEN_IDENTITY_TYPE } from './constants.ts';
import type { ApiTokenActor } from './types.ts';

/**
 * The actor of a token `verify` answered. It asks neither for the expiry nor for
 * what the owner holds now, so one of `getOne` or `getMany` is not enough.
 */
export async function createApiTokenActor(token: ApiToken) : Promise<ApiTokenActor> {
    const owner = await readOwner(token);
    const identity = owner && token.actsAsOwner ? owner : {
        type: API_TOKEN_IDENTITY_TYPE,
        id: token.id,
        realmId: owner?.realmId,
        realmName: owner?.realmName,
    };
    const grants = await Promise.all(token.grants.map((grant) => normalizeGrant(grant)));
    const snapshot = buildTokenSnapshot(grants);

    return {
        identity,
        token,
        snapshot,
        grants: async () => grants,
        permissionEvaluator: await createAuthorizationSnapshotEvaluator({ snapshot, identity }),
    };
}
