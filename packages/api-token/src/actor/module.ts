/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ActorIdentity, Grant } from '@authup/access';
import { createAuthorizationSnapshotEvaluator } from '@authup/access';
import { buildTokenSnapshot, normalizeGrant } from '../grant/index.ts';
import type { ApiTokenActor, ApiTokenReference } from './types.ts';

/** Internal: it asks neither for the expiry nor for the owner, so only a verified token may come here. */
export async function createApiTokenActor(
    token: Omit<ApiTokenReference, 'isStatic'> & { grants: Grant[] },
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
