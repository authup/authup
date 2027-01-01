/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType, aggregateGrants } from '@authup/access';
import type { AuthorizationSnapshot, Grant } from '@authup/access';

/** The snapshot of a token: each permission it names demands one of its grants. */
export function buildTokenSnapshot(grants: Grant[]) : AuthorizationSnapshot {
    return {
        definitions: aggregateGrants(grants).map(({ permission }) => ({
            permission,
            policies: [{ type: BuiltInPolicyType.PERMISSION_BINDING }],
        })),
        grants,
    };
}
