/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { buildPathScopeCondition } from '@authup/client-web-kit';
import type {
    Client,
    Path,
    Permission,
    Policy,
    Role,
    User,
} from '@authup/core-kit';
import type { IClient } from '@authup/core-http-kit';
import { and, defineQuery, eq } from '@rapiq/core';
import { PATH_SCOPE_LIMIT, collectPathPages } from '../path-scope/index.ts';
import type { PathDeleteImpact } from './types.ts';

/**
 * Every folder of the subtree, the folder itself included, as the ids the
 * occupant counts filter by. `realmId` is the folder's own value, `null` for
 * the global tree: the same path may exist in every tree.
 *
 * It pages through {@see collectPathPages}, the same bounded walk the folder
 * scope uses, so one ceiling governs both.
 */
export async function collectPathSubtree(
    client: IClient,
    realmId: string | null,
    path: string,
) : Promise<{ ids: string[], truncated: boolean }> {
    const collected = await collectPathPages((offset) => client.path.getMany(defineQuery<Path>({
        filters: and(eq('realmId', realmId), buildPathScopeCondition(path)),
        sorts: ['path'],
        pagination: {
            limit: PATH_SCOPE_LIMIT,
            offset,
        },
    })));

    return {
        ids: collected.data.map((entry) => entry.id),
        truncated: collected.truncated,
    };
}

/** The total of a collection read, or null when it was refused or failed. */
async function readTotal(
    load: () => Promise<{ meta: { total: number } }>,
) : Promise<number | null> {
    try {
        const response = await load();

        return response.meta.total;
    } catch {
        return null;
    }
}

/**
 * Read what a folder delete would unfile, in every realm the actor can read.
 *
 * The counts are `meta.total` reads with `limit: 1`, so nothing but the number
 * travels. The delete proceeds whatever could not be read, since an operator
 * who may delete the folder is not blocked by being unable to count what is
 * in it.
 */
export async function readPathDeleteImpact(
    client: IClient,
    path: Pick<Path, 'path' | 'realmId'>,
) : Promise<PathDeleteImpact> {
    const unknown : PathDeleteImpact = {
        paths: null,
        users: null,
        clients: null,
        roles: null,
        permissions: null,
        policies: null,
    };

    let ids : string[];

    try {
        const subtree = await collectPathSubtree(client, path.realmId, path.path);

        if (subtree.truncated) {
            return unknown;
        }

        ids = subtree.ids;
    } catch {
        return unknown;
    }

    const filters = { pathId: ids };
    const pagination = { limit: 1 };

    const [users, clients, roles, permissions, policies] = await Promise.all([
        readTotal(() => client.user.getMany(defineQuery<User>({ filters, pagination }))),
        readTotal(() => client.client.getMany(defineQuery<Client>({ filters, pagination }))),
        readTotal(() => client.role.getMany(defineQuery<Role>({ filters, pagination }))),
        readTotal(() => client.permission.getMany(defineQuery<Permission>({ filters, pagination }))),
        readTotal(() => client.policy.getMany(defineQuery<Policy>({ filters, pagination }))),
    ]);

    return {
        // the folder itself is in the subtree and is not a subfolder of
        // itself, so it does not count towards what is deleted BELOW it
        paths: Math.max(ids.length - 1, 0),
        users,
        clients,
        roles,
        permissions,
        policies,
    };
}
