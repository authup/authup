/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { API_TOKEN_IDENTITY_TYPE, createAuthorizationSnapshotEvaluator } from '@authup/access';
import { buildTokenSnapshot, normalizeGrant } from './delegation.ts';
import type { ApiToken, ApiTokenActor } from './types.ts';

/**
 * What a service written against authup's evaluator receives for a request made
 * with the token. With an owner, the identity is the owner's, and only `token`
 * tells the request from a login. Without one it is of the type `apiToken`: a
 * policy for users or clients only does not pass, an inverted one does.
 */
export async function createApiTokenActor(
    token: Pick<ApiToken, 'id' | 'name' | 'grants' | 'owner' | 'realmId' | 'realmName' | 'expiresAt'>,
) : Promise<ApiTokenActor> {
    const identity = token.owner ?? {
        type: API_TOKEN_IDENTITY_TYPE,
        id: token.id,
        realmId: token.realmId,
        realmName: token.realmName,
    };
    const grants = await Promise.all(token.grants.map((grant) => normalizeGrant(grant)));
    const snapshot = buildTokenSnapshot(grants);

    return {
        identity,
        token: { id: token.id, name: token.name },
        snapshot,
        grants: async () => grants,
        permissionEvaluator: await createAuthorizationSnapshotEvaluator({ snapshot, identity }),
        ...(token.expiresAt === undefined ? {} : { expiresAt: token.expiresAt }),
    };
}
