/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ActorIdentity } from '@authup/access';
import { createAuthorizationSnapshotEvaluator } from '@authup/access';
import { buildTokenSnapshot, normalizeGrant } from './delegation.ts';
import type { ApiToken, ApiTokenActor } from './types.ts';

/** Internal: it asks neither for the expiry nor for the owner, so only a verified token may come here. */
export async function createApiTokenActor(
    token: Pick<ApiToken, 'id' | 'name' | 'grants' | 'expiresAt'>,
    identity: ActorIdentity,
    isStatic: boolean,
) : Promise<ApiTokenActor> {
    const {
        id, 
        name, 
        expiresAt, 
    } = token;
    const grants = await Promise.all(token.grants.map((grant) => normalizeGrant(grant)));
    const snapshot = buildTokenSnapshot(grants);

    return {
        identity,
        token: {
            id,
            name,
            isStatic,
            expiresAt,
        },
        snapshot,
        grants: async () => grants,
        permissionEvaluator: await createAuthorizationSnapshotEvaluator({ snapshot, identity }),
    };
}
