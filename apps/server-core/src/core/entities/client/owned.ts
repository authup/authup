/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client } from '@authup/core-kit';
import type { ClientOwnedDefinitionsContext } from './types.ts';

/**
 * Policy references are RESTRICT, so the client's access gate is
 * detached, then its permissions (their bindings and grants cascade)
 * and its policy trees (deepest first) go before the client row.
 */
export async function removeClientOwnedDefinitions(
    client: Client,
    ctx: ClientOwnedDefinitionsContext,
): Promise<void> {
    if (client.accessPolicyId) {
        const policy = await ctx.policyRepository.findOneById(client.accessPolicyId);

        if (policy && policy.clientId === client.id) {
            // inactive too, so a failure further down leaves a closed client;
            // only the two columns, on the locked row, so a concurrent write
            // to the client survives
            const detached: Pick<Client, 'accessPolicyId' | 'active'> = {
                accessPolicyId: null,
                active: false,
            };

            await ctx.repository.transaction(async (repository) => {
                const row = await repository.findOneBy({ id: client.id });

                if (row) {
                    await repository.save(repository.merge(row, detached));
                }
            }, { lock: 'write-non-key' });

            Object.assign(client, detached);
        }
    }

    const permissions = await ctx.permissionRepository.findManyBy({ clientId: client.id });

    for (const permission of permissions) {
        await ctx.permissionRepository.remove(permission);
    }

    const roots = await ctx.policyRepository.findManyBy({ clientId: client.id, parentId: null });

    for (const root of roots) {
        await ctx.policyRepository.deleteFromTree(root);
    }
}
