/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { API_TOKEN_IDENTITY_TYPE, createAuthorizationSnapshotEvaluator } from '@authup/access';
import { buildTokenSnapshot, normalizeGrant } from './delegation.ts';
import type { ApiToken, ApiTokenActor } from './types.ts';

/** Internal: it asks neither for the expiry nor for the owner, so only a verified token may come here. */
export async function createApiTokenActor(
    token: Omit<ApiToken, 'createdAt' | 'createdBy'>,
    isStatic: boolean,
) : Promise<ApiTokenActor> {
    const {
        id,
        name,
        expiresAt,
        realmId,
        realmName,
    } = token;
    const identity = token.owner ?? {
        type: API_TOKEN_IDENTITY_TYPE,
        id,
        realmId,
        realmName,
    };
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
