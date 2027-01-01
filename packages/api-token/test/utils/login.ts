/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ActorIdentity, AuthorizationGrant, AuthorizationSnapshot } from '@authup/access';
import { buildAuthorizationSnapshot } from '@authup/access';

export const REALM_ID = '0198f0a0-0000-7000-8000-000000000001';
export const REALM_ID_OTHER = '0198f0a0-0000-7000-8000-000000000002';
export const SUBJECT_ID = '0198f0a0-0000-7000-8000-00000000000a';

export const USER : ActorIdentity = {
    type: 'user',
    id: SUBJECT_ID,
    realmId: REALM_ID,
    realmName: 'one',
};

/** What authup binds to every new permission. */
export const SYSTEM_DEFAULT = {
    type: 'composite',
    decisionStrategy: 'unanimous',
    children: [{ type: 'identity' }, { type: 'permissionBinding' }],
};

/** Who creates a token for themselves, and what they hold. */
export type Login = { identity: ActorIdentity, snapshot: AuthorizationSnapshot };

export type LoginOptions = {
    /** The policies of the definition of every permission granted. */
    definition?: Record<string, any>[],
    strategy?: 'unanimous' | 'affirmative' | 'consensus' | null,
    /** The policies the grants name by key. */
    policies?: Record<string, Record<string, any>>,
    grants: AuthorizationGrant[],
    identity?: ActorIdentity,
};

/** A user signed in through authup: its catalog and introspected grants as a real snapshot. */
export async function createLogin(options: LoginOptions) : Promise<Login> {
    const definition = options.definition ?? [SYSTEM_DEFAULT];
    const names = new Map(options.grants.map((grant) => [
        `${grant.realm_id}/${grant.client_id}/${grant.name}`,
        {
            name: grant.name,
            realmId: grant.realm_id ?? null,
            clientId: grant.client_id ?? null,
            decisionStrategy: options.strategy ?? null,
            policies: definition.map((_, index) => `definition-${index}`),
        },
    ]));

    return {
        identity: options.identity ?? USER,
        snapshot: await buildAuthorizationSnapshot({
            catalog: {
                policies: {
                    ...options.policies,
                    ...Object.fromEntries(definition.map((policy, index) => [`definition-${index}`, policy])),
                },
                permissions: names.values().toArray(),
            },
            grants: options.grants,
        }),
    };
}

/** The owner of a token, limited by what they hold. */
export function toOwner({ identity, snapshot }: Login) {
    return { ...identity, grants: snapshot.grants! };
}
